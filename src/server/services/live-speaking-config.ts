import "server-only";

import { X509Certificate } from "node:crypto";

import { SEARCH_SITE_ORIGIN } from "@/lib/seo/indexing";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

const ownerId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const projectRef = /^[a-z0-9]{20}$/u;
const branchHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/u;

const budgetRole = "jobsearch_voice_budget_writer";

function matchesDatabase(raw: string | undefined, project: string, role?: string) {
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

// Production has a fixed destination independent of the incoming request and
// Preview branch alias. Never infer permission from NODE_ENV or an Origin alone.
const productionHost = "job-searches.vercel.app";
const repositoryId = "1273185192"; // AleksVo1/jobSearch

function speakingAudience() {
  const env = process.env;
  if (env.SPEAKING_FREE_ACCOUNT_CONFIRMED !== "true" || env.NODE_ENV !== "production" ||
      env.VERCEL !== "1") return null;
  if (env.SPEAKING_ACCESS_MODE === "production-signed-in") {
    return env.VERCEL_ENV === "production" && env.VERCEL_TARGET_ENV === "production" &&
      env.VERCEL_GIT_PROVIDER === "github" && env.VERCEL_GIT_REPO_ID === repositoryId &&
      env.VERCEL_GIT_COMMIT_REF === "main" && env.VERCEL_PROJECT_PRODUCTION_URL === productionHost &&
      env.SPEAKING_PILOT_ORIGIN === "https://" + productionHost && !env.SPEAKING_PILOT_OWNER_ID
      ? { mode: "production-signed-in", host: productionHost } as const : null;
  }
  const host = env.VERCEL_BRANCH_URL;
  if (env.SPEAKING_ACCESS_MODE !== "preview-one" || env.VERCEL_ENV !== "preview" ||
      env.VERCEL_TARGET_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "pilot/speaking" ||
      !host || !branchHost.test(host) || !env.VERCEL_PROJECT_PRODUCTION_URL ||
      host === env.VERCEL_PROJECT_PRODUCTION_URL || host === productionHost ||
      env.SPEAKING_PILOT_ORIGIN !== "https://" + host || env.SPEAKING_PILOT_ORIGIN === SEARCH_SITE_ORIGIN) return null;
  const owner = env.SPEAKING_PILOT_OWNER_ID;
  return owner && ownerId.test(owner) ? { mode: "preview-one", host, owner } as const : null;
}

// These are consistency checks over server-supplied settings, not an attestation
// of the hosting platform or billing plan. Production is for signed-in accounts only.
export function liveSpeakingConfig() {
  const env = process.env;
  const audience = speakingAudience();
  if (!audience) return null;
  const origin = "https://" + audience.host;
  const { SPEAKING_PILOT_PROJECT_REF: project,
    SPEAKING_CF_ACCOUNT_ID: account, SPEAKING_CF_API_TOKEN: token,
    SPEAKING_PILOT_BUDGET_URL: budgetUrl } = env;
  if (!project || !projectRef.test(project)) return null;
  if (!account || !/^[a-f0-9]{32}$/iu.test(account) || !token || !/^[A-Za-z0-9_-]{20,256}$/u.test(token)) return null;
  const supabase = getSupabasePublicConfig();
  if (!supabase || supabase.url.replace(/\/$/u, "") !== "https://" + project + ".supabase.co" ||
      !matchesDatabase(env.DATABASE_URL ?? env.POSTGRES_URL, project) ||
      !budgetUrl || !matchesDatabase(budgetUrl, project, budgetRole)) return null;
  const ca = verifiedCa(env.SPEAKING_PILOT_DB_CA_PEM);
  if (ca === null) return null;
  return { ...audience, origin, account, token, budgetUrl, ca };
}

type PilotConfig = NonNullable<ReturnType<typeof liveSpeakingConfig>>;

export function isLiveSpeakingPilot(config: PilotConfig, host: string | null, identity: {
  authenticated: boolean;
  ownerKey: string;
  user: { id: string; is_anonymous?: boolean } | null;
}) {
  const { user } = identity;
  if (host !== config.host || !identity.authenticated || !user || !ownerId.test(user.id) ||
      user.id !== identity.ownerKey || user.is_anonymous === true) return false;
  // Supabase Auth can issue sessions even to anonymous users. Require a
  // verified permanent account in production; never derive it from an email.
  return config.mode === "production-signed-in" ? user.is_anonymous === false : user.id === config.owner;
}
