#!/usr/bin/env bash
set -euo pipefail
umask 077
case "${1-}" in
  '') suite=tests/external-source-stage1.test.mjs ;;
  jobicy-hosted) suite=tests/jobicy-hosted.test.mjs ;;
  jobicy-bootstrap) suite=tests/jobicy-preview-bootstrap.test.mjs ;;
  live-speaking) suite=tests/live-speaking-budget.test.mjs ;;
  notifications) suite=tests/notification-pagination.test.mjs ;;
  resume-import) suite=tests/resume-builder-import.test.mjs ;;
  *) printf 'Expected no argument, jobicy-hosted, jobicy-bootstrap, live-speaking, notifications or resume-import\n' >&2; exit 2 ;;
esac

# Caller supplies existing binaries and an explicitly writable directory.
# Never use a configured application DB/credential. This script only creates a fresh cluster.
BIN="${STAGE1_PG_BIN:?Set the path to existing PostgreSQL 17.12 binaries}"
SHARE="${STAGE1_PG_SHARE:?Set the PostgreSQL 17.12 share directory}"
SCRATCH="${STAGE1_SCRATCH_ROOT:?Set an explicit writable scratch directory}"
if [[ -n "${STAGE1_PG_LIB:-}" ]]; then
  export LD_LIBRARY_PATH="$STAGE1_PG_LIB"
fi
"$BIN/postgres" --version | grep -Eq 'PostgreSQL\) 17\.12([[:space:]]|$)'
test -d "$SHARE"
test -w "$SCRATCH"

work="$(mktemp -d "$SCRATCH/jobsearch-stage1-cluster.XXXXXXXX")"
data="$work/data"
live=false
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ "$live" == true ]] && ! "$BIN/pg_ctl" -D "$data" -m fast -w -t 15 stop >/dev/null; then
    printf '%s\n' 'Disposable cluster failed to stop; do not reuse it.' >&2
    exit 1
  fi
  case "$work" in "$SCRATCH"/jobsearch-stage1-cluster.*) rm -rf -- "$work" ;; *) exit 1 ;; esac
  exit "$rc"
}
trap cleanup EXIT
# No user/session/production credential is read or used.
admin=stage1_admin
password="$(openssl rand -hex 24)"
database="stage1_$(openssl rand -hex 8)"
port="$(node --input-type=module -e 'import net from "node:net"; const s=net.createServer(); s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close();})')"
printf '%s\n' "$password" > "$work/password"
"$BIN/initdb" -D "$data" -L "$SHARE" --username="$admin" --pwfile="$work/password" \
  --auth-local=scram-sha-256 --auth-host=scram-sha-256 --encoding=UTF8 --locale=C.UTF-8 >/dev/null
rm "$work/password"
cat >> "$data/postgresql.conf" <<CFG
listen_addresses = '127.0.0.1'
unix_socket_directories = ''
port = $port
cluster_name = '$database'
ssl = off
jit = off
max_connections = 12
shared_buffers = '32MB'
CFG
if ! "$BIN/pg_ctl" -D "$data" -l "$work/postgres.log" -t 20 -w start >/dev/null; then
  if "$BIN/pg_ctl" -D "$data" status >/dev/null 2>&1; then live=true; fi
  printf '%s\n' 'Could not start the fresh PostgreSQL 17.12 fixture.' >&2
  exit 1
fi
live=true
env -i PATH="$PATH" LD_LIBRARY_PATH="${STAGE1_PG_LIB:-}" PGPASSWORD="$password" \
  "$BIN/createdb" -h 127.0.0.1 -p "$port" -U "$admin" "$database"
repo="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$repo"
env -i PATH="$PATH" HOME="$work" TMPDIR="$work" \
  JOB_SEARCH_STAGE1_PG_DSN="postgresql://$admin:$password@127.0.0.1:$port/$database" \
  JOB_SEARCH_STAGE1_CLUSTER="$database" \
  node --unhandled-rejections=strict --test --test-reporter=spec "$suite"
