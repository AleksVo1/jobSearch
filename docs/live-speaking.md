# Speaking: opt-in voice conversation (staged, default off)

A turn-based voice chat, not a pronunciation test or a streaming phone call.
The two independent opt-in configurations are **all permanent signed-in
accounts on the main site** or **a single tester on a protected Preview**.
Neither is enabled by deploying the code alone. Guests, anonymous Supabase
sessions and unrecognized account types cannot access production voice chat.
A user can listen to the opening question on the device,
then explicitly consent, record up to 20 seconds and press **Send**. Reaching
the time limit does not send the clip. Every new recording requires a tap.
The old, separate recording-and-review flow is available via
`?tab=speaking&practice=review` and stays the default while the gate is off.

## Privacy and failure behavior

- The browser asks for the microphone only after a separate affirmative action.
  Discard, backgrounding, unmount and end release it; no open mic during playback.
  Requests already sent cannot be recalled. Navigation aborts pending requests
  and clears the in-memory conversation, not any pre-existing review history.
- Audio is decoded on the device. Only the submitted PCM clip goes to the
  transcription model; the dialogue model receives the current transcript,
  the opening question and at most two prior exchanges. No resume, account ID,
  authentication cookies or personal metadata go to either model.
- The page and API share the same server-side pilot check; the API additionally
  checks the POST origin and current account scope before reading audio or
  reserving budget. The app does not persist audio or dialogue and does not feed this flow into the existing scoring,
  feedback, history or mistake-bank services. No transcript or response bodies
  in logs. Disable any deployment-level request body/trace capture separately.
- Only a browser-reported local English voice is selected for playback. No
  external TTS, default voice fallback, cloud browser ASR, paid provider,
  auto-resubmission, API retries or tool calls. If playback is blocked, tap
  Listen. With no local voice, read the reply or retry after installing one.
- Shared reservation failures, unknown statuses and unavailable storage fail
  closed. Counters are not refunded after provider errors. Quota exhaustion
  stops the conversation; after 00:00 UTC refresh to request a new turn.

## Main site: opt in all signed-in accounts without a Preview

These steps are for the authorized project operator. This change does not
install SQL, set secrets, enable a provider or verify the live deployment.
Never paste a token, password or connection string into chat, a pull request,
browser code or a `NEXT_PUBLIC_` variable.

1. Confirm that the dedicated Cloudflare account runs **Workers Free**, with
   a hard stop and no paid plan, unified billing, AI Gateway, or usage by a
   second installation. Verify current model availability, prices and the
   provider's data terms. There is no runtime billing-plan lookup. Review
   and publish the applicable privacy notice before accepting real recordings;
   `landing-preview` is a bilingual draft, not an effective policy. Disable
   request-body logging, session capture and traces containing voice or text.
2. Verify the main Supabase project in the dashboard. Its public Auth URL
   (`NEXT_PUBLIC_SUPABASE_URL`), publishable key and active application DSN
   (`DATABASE_URL`, or `POSTGRES_URL` when unset) must belong to it. In its
   SQL Editor, after approval, install
   [the staged budget SQL](../drizzle/staged/0030_live_speaking_budget.sql)
   **once**. It is intentionally not auto-migrated. Check for an existing
   installation first; do not reset a live counter. Confirm the private
   schema, function and role grants. The new `jobsearch_voice_budget_writer`
   starts `NOLOGIN`. Provision a unique, strong secret and allow login only
   for that restricted role using an approved secure credential channel.
   Verify its access is limited to calling the reservation function, not
   reading counters or application data. Do not reuse an admin/app login.
3. In the Vercel project, **Settings → Environment Variables → Production**
   only, set the server-side values below. The historical `SPEAKING_PILOT_`
   names are shared by both modes, **not** their values. No Preview
   deployment, individual user keys or owner allowlist is needed.
   - `SPEAKING_PILOT_ORIGIN=https://job-searches.vercel.app` (no trailing slash).
   - `SPEAKING_PILOT_PROJECT_REF`: the main Supabase project reference.
   - `SPEAKING_PILOT_BUDGET_URL`: the writer's own connection string for
     this project. Use the Supabase dashboard's direct or shared-pooler
     hostname and explicit port 5432 or 6543, database `postgres` and a
     URL-encoded password. The shared pooler username is
     `jobsearch_voice_budget_writer.PROJECT_REF`; for direct access omit the
     suffix. Both database URLs accept only the optional hints
     `sslmode=require` and `pgbouncer=true`. The separate budget connection
     always verifies the certificate and hostname. If needed, supply the
     official root certificate in `SPEAKING_PILOT_DB_CA_PEM`. Never disable TLS
     verification or change the application's credentials for this feature.
   - `SPEAKING_CF_ACCOUNT_ID` and `SPEAKING_CF_API_TOKEN`: the dedicated
     account ID and a restricted Workers AI inference token. Protect secrets
     as sensitive variables. **Leave `SPEAKING_PILOT_OWNER_ID` unset**.
4. Check Vercel's automatic system variables are enabled for the GitHub
   integration. Do not enter these yourself. Only `VERCEL=1`,
   `VERCEL_ENV=production`, `VERCEL_TARGET_ENV=production`,
   `VERCEL_GIT_PROVIDER=github`, `VERCEL_GIT_REPO_ID=1273185192`
   (`AleksVo1/jobSearch`), `VERCEL_GIT_COMMIT_REF=main` and
   `VERCEL_PROJECT_PRODUCTION_URL=job-searches.vercel.app` qualify. Missing
   metadata, another primary domain, branch aliases and custom domains fail
   closed. Request hostname and POST origin must also match exactly.
5. Only after checking the account, privacy, database login, TLS and rights,
   set `SPEAKING_FREE_ACCOUNT_CONFIRMED=true` and
   `SPEAKING_ACCESS_MODE=production-signed-in` in Production, then deploy the
   reviewed `main` commit. Verify
   [Speaking](https://job-searches.vercel.app/english-learning?tab=speaking)
   on the canonical host: guest sees only the existing practice mode, two
   independent permanent accounts see the chat, and neither grants the other
   access to its practice scope. Use only consenting testers with a short,
   non-personal example after the operator confirms configuration. Verify both
   languages, discard before Send, transcript, follow-up, local playback or
   text, the two counters and the provider meter. Verify no body capture. If
   the API or storage fails, do not switch to a paid provider.

**Stop production:** remove the access mode and redeploy. For an immediate
cutoff across older deployments, revoke the dedicated Workers AI token and
withdraw reservation access in the same project:
`REVOKE EXECUTE ON FUNCTION jobsearch_voice_private.reserve(text) FROM jobsearch_voice_budget_writer;`
No table deletion, counter reset or global Auth change is needed. Calls that
were already sent cannot be recalled.

## Optional isolated one-account Preview

1. Obtain approval to test with **one named tester** and a **dedicated,
   genuinely Workers Free** account without paid Workers, unified billing or
   AI Gateway. The app cannot check subscription status. The free-plan hard
   stop, not the estimates below, prevents overages. Never configure a paid
   account for this flag.
2. Use the trusted Git branch `pilot/speaking` in a protected Vercel Preview
   and a separate Supabase project with synthetic records and a test login.
   Verify that its project ref is different from production. In Vercel, scope
   the variables to **Preview → this Git branch only**; never add them to all
   Preview branches or Production. Keep platform-managed system variables
   enabled; don't manually spoof them, grant public bypasses or share Preview
   secrets with untrusted/fork builds.
3. In that isolated Preview database only, install
   `drizzle/staged/0030_live_speaking_budget.sql` after approval. It is outside
   the migration journal. This creates a restricted budget-writer role with
   `NOLOGIN`: only that role has the granted reservation capability, and it
   cannot read or write the counters directly. The reservation routine names
   its private table explicitly and searches trusted schemas before `pg_temp`.
   Have the authorized operator
   enable that login only in the isolated project and assign its own secret.
   Confirm public roles cannot access the schema/function, no other app-data
   privileges were inherited, and deployment traces do not capture voice bodies.
   Do not reuse the provider account across independently counted deployments.
4. Use the protected **generated branch alias**. The server requires
   `VERCEL=1`, `VERCEL_ENV=preview`, `VERCEL_TARGET_ENV=preview`, the exact Git
   ref, and an exact TLS origin matching `VERCEL_BRANCH_URL`. Production
   domains, deployment aliases other than the configured branch alias, and
   missing system metadata all fail closed. Before enabling, set:
   - `SPEAKING_PILOT_ORIGIN` to `https://` plus that exact branch hostname.
   - `SPEAKING_PILOT_PROJECT_REF` to the isolated Supabase project ref.
     The existing public Auth URL and active `DATABASE_URL` (or
     `POSTGRES_URL` if unset) must agree on this ref. The DB must use the
     documented Supabase direct or pooler endpoint for this project.
   - `SPEAKING_PILOT_BUDGET_URL` to the separate
     `jobsearch_voice_budget_writer` connection in that same Preview project
     (append `.PROJECT-REF` to the username for the Supabase shared pooler).
     The new voice-budget connection checks the TLS certificate and hostname;
     it never falls back to the shared app login. Prepared statements are
     off and the `pgbouncer=true` hint is not sent to PostgreSQL. If required, supply the
     official Supabase root CA in `SPEAKING_PILOT_DB_CA_PEM`. Verify this
     connection in Preview; do not relax certificate verification.
   - `SPEAKING_PILOT_OWNER_ID` to the **single** authenticated tester UUID from
     the isolated project's Auth records. No wildcards, lists, emails or
     account keys taken from request data.
   - Server-only `SPEAKING_CF_ACCOUNT_ID` and a least-privilege
     `SPEAKING_CF_API_TOKEN` for that dedicated Free account. No personal user
     keys or public copies.
   - Finally, `SPEAKING_ACCESS_MODE=preview-one` and
     `SPEAKING_FREE_ACCOUNT_CONFIRMED=true`.
5. On the actual protected Preview, confirm that a guest, a different test
   account and the wrong alias cannot see or exercise the pilot and don't
   consume quota. Verify the approved tester's sign-in and scope on the same
   auth project. Only with explicit approval, send synthetic/consented turns
   and verify payload compatibility, latency and provider metering. Use
   physical iPhone Safari and Android Chrome for interruption, local voice,
   autoplay and slow-network checks. None of these hosted checks were run here.

**Trust boundary:** Vercel metadata and configured project refs are
consistency checks over server-controlled settings, not independent platform or
account attestation. Isolation depends on the operator creating a separate
project, restricting branch and environment access and verifying flags and
credentials. Do not enable if these checks cannot be satisfied.

**Stop:** Revoke the pilot's provider token and disable the protected
Preview to stop existing immutable deployments as well as new ones; remove the
pilot flags before redeploying. Changing the current project settings alone
should not be assumed to disable previously created deployments.

## Proposed cost policy, not a provider guarantee

UTC daily cap: **64 total reserved attempts**, **8 per account**. A single row
is locked atomically in PostgreSQL. In Production the pool is shared:
eight attempts per account is a ceiling, not guaranteed availability for each
person. The separate one-account Preview can use at most eight total attempts. The stored fields are UTC date, total attempts
and counts indexed by daily HMACs of account IDs; contents are replaced on the
first request of the next day. The final minute of the day rejects new requests
to avoid a reservation straddling the billing reset. The per-user quota and
daily identifier can change on service-token rotation; the global cap remains.

For sizing, allow **128 Neurons per attempt**, or **8,192** of the current
**10,000 Neurons/day** free allowance, including reserve for provider overhead.
The app limits input to 20 seconds of mono 16 kHz PCM, a conversation context
of up to 2,400 UTF-8 bytes and up to 384 generated tokens. At the pricing
review, Whisper Turbo was 46.63 Neurons/audio minute, GPT-OSS-20B was
18,182/27,273 per million input/output tokens. This is a conservative planning
estimate, *not* a measurement, token ceiling for internal model processing,
or proof of zero cost. Verify the account and current prices before enabling.

References:
[Workers AI data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/),
[Supabase anonymous sessions](https://supabase.com/docs/guides/auth/auth-anonymous),
[Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/),
[Whisper input](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/schema-input.json),
[GPT-OSS-20B](https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/),
[Chat API](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/),
[local voice capability](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService),
[Vercel runtime system variables](https://vercel.com/docs/environment-variables/system-environment-variables),
[Vercel Deployment Protection](https://vercel.com/docs/deployment-protection), and
[Supabase connection strings](https://supabase.com/docs/guides/database/connecting-to-postgres).

## Local checks

- `node --test tests/live-speaking.test.mjs` (mocked model transport, SSR/API production and Preview gates, account isolation, consent, scope and quota)
- `CHROME_PATH=/path/to/chrome node --test scripts/test-live-speaking-ui.mjs`
  (isolated Chromium with synthetic mic, mocked speech/HTTP and one real tone codec pass)
- `bash scripts/test-external-source-stage1-local-pg.sh live-speaking`
  (supply the same `STAGE1_PG_*` and `STAGE1_SCRATCH_ROOT` as the other PG 17.12 fixtures;
  a new loopback cluster only, never an existing DB)
- `next typegen`, `tsc --noEmit`, ESLint on the changed TypeScript and scripts.
