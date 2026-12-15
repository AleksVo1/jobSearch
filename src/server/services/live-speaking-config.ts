import "server-only";

import { X509Certificate } from "node:crypto";

import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const ownerId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const projectRef = /^[a-z0-9]{20}$/u;
const branchHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/u;

const budgetRole = "jobsearch_voice_budget_writer";

function previewDatabase(raw: string | undefined, project: string, role?: string) {
  if (!raw) return false;
  try {
    const url = new URL(raw);
    if (!["postgresql:", "postgres:"].includes(url.protocol) || url.pathname !== "/postgres" ||
        !url.username || !url.password || url.hash || !["5432", "6543"].includes(url.port)) return false;
    const options = [...url.searchParams];
    if (new Set(options.map(([key]) => key)).size !== options.length ||
        options.some(([key, value]) => !((key === "sslmode" && value === "require") ||
          (key === "pgbouncer" && value === "true")))) return false;
    if (url.hostname === "db." + project + ".supabase.co") return !role || url.username === role;
    return /^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/u.test(url.hostname) &&
      (role ? url.username === role + "." + project : url.username.endsWith("." + project));
  } catch {
    return false;
  }
}

function verifiedCa(value: string | undefined) {
  if (value === undefined) return undefined;
  const ca = value.trim().replaceAll("\r\n", "\n");
  if (ca.length > 8192 || !/^-----BEGIN CERTIFICATE-----\n[A-Za-z0-9+/=\n]+\n-----END CERTIFICATE-----$/u.test(ca)) {
    return null;
  }
  try {
    const parsed = new X509Certificate(ca);
    const now = Date.now();
    return parsed.ca && Date.parse(parsed.validFrom) <= now && Date.parse(parsed.validTo) > now
      ? parsed.toString() : null;
  } catch {
    return null;
  }
}

// These are deployment consistency checks, not platform/account attestation.
// The operator must isolate the trusted Preview env, project and Free account.
export function liveSpeakingConfig() {
  const env = process.env;
  const { SPEAKING_PILOT_OWNER_ID: owner, SPEAKING_PILOT_PROJECT_REF: project,
    SPEAKING_PILOT_ORIGIN: origin, SPEAKING_CF_ACCOUNT_ID: account, SPEAKING_CF_API_TOKEN: token,
    SPEAKING_PILOT_BUDGET_URL: budgetUrl, VERCEL_BRANCH_URL: host,
    VERCEL_PROJECT_PRODUCTION_URL: productionHost } = env;
  if (env.SPEAKING_ACCESS_MODE !== "preview-one" || env.SPEAKING_FREE_ACCOUNT_CONFIRMED !== "true" ||
      env.NODE_ENV !== "production" || env.VERCEL !== "1" ||
      env.VERCEL_ENV !== "preview" || env.VERCEL_TARGET_ENV !== "preview" ||
      env.VERCEL_GIT_COMMIT_REF !== "pilot/speaking") return null;
  if (!owner || !ownerId.test(owner) || !project || !projectRef.test(project) ||
      !host || !branchHost.test(host) || !productionHost || host === productionHost ||
      origin !== "https://" + host || origin === SEARCH_SITE_ORIGIN) return null;
  if (!account || !/^[a-f0-9]{32}$/iu.test(account) || !token || !/^[A-Za-z0-9_-]{20,256}$/u.test(token)) return null;
  const supabase = getSupabasePublicConfig();
  if (!supabase || supabase.url.replace(/\/$/u, "") !== "https://" + project + ".supabase.co" ||
      !previewDatabase(env.DATABASE_URL ?? env.POSTGRES_URL, project) ||
      !budgetUrl || !previewDatabase(budgetUrl, project, budgetRole)) return null;
  const ca = verifiedCa(env.SPEAKING_PILOT_DB_CA_PEM);
  if (ca === null) return null;
  return { owner, host, origin, account, token, budgetUrl, ca };
}

type PilotConfig = NonNullable<ReturnType<typeof liveSpeakingConfig>>;

export function isLiveSpeakingPilot(config: PilotConfig, host: string | null, identity: {
  authenticated: boolean;
  ownerKey: string;
  user: { id: string } | null;
}) {
  return host === config.host && identity.authenticated &&
    identity.user?.id === config.owner && identity.ownerKey === config.owner;
}
