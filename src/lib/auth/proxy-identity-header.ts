import { createHmac, timingSafeEqual } from "node:crypto";

export const PROXY_USER_HEADER = "x-jobsearch-verified-user";

export interface ProxyVerifiedUser {
  id: string;
  email?: string;
  created_at?: string;
  email_confirmed_at?: string;
  is_anonymous?: boolean;
}

interface SignedPayload extends ProxyVerifiedUser {
  exp: number;
}

function getSigningSecret(): string | null {
  const secret =
    process.env.CRON_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.DATABASE_URL?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

function signEncoded(encoded: string, secret: string) {
  return createHmac("sha256", secret)
    .update(`proxy-user:v1:${encoded}`)
    .digest("base64url");
}

export function createProxyUserHeader(user: ProxyVerifiedUser): string | null {
  const secret = getSigningSecret();
  if (!secret) return null;

  const payload: SignedPayload = {
    id: user.id,
    email: user.email,
    created_at: user.created_at,
    email_confirmed_at: user.email_confirmed_at,
    is_anonymous: user.is_anonymous,
    exp: Date.now() + 30_000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signEncoded(encoded, secret);
  return `${encoded}.${signature}`;
}

export function verifyProxyUserHeader(value: string | null | undefined): ProxyVerifiedUser | null {
  if (!value) return null;
  const secret = getSigningSecret();
  if (!secret) return null;

  const dotIndex = value.indexOf(".");
  if (dotIndex <= 0 || dotIndex === value.length - 1) return null;

  const encoded = value.slice(0, dotIndex);
  const receivedSig = value.slice(dotIndex + 1);
  const expectedSig = signEncoded(encoded, secret);

  const receivedBuf = Buffer.from(receivedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (receivedBuf.length !== expectedBuf.length || !timingSafeEqual(receivedBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<SignedPayload>;
    if (
      typeof parsed.id !== "string" ||
      !parsed.id ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    return {
      id: parsed.id,
      email: typeof parsed.email === "string" ? parsed.email : undefined,
      is_anonymous: typeof parsed.is_anonymous === "boolean" ? parsed.is_anonymous : undefined,
      created_at: typeof parsed.created_at === "string" ? parsed.created_at : undefined,
      email_confirmed_at:
        typeof parsed.email_confirmed_at === "string" ? parsed.email_confirmed_at : undefined,
    };
  } catch {
    return null;
  }
}
