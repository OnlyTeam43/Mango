import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export interface OAuthCodePayload {
  userId: string;
  userEmail: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for OAuth signing.");
  }
  return secret;
}

export function signOAuthCode(payload: OAuthCodePayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", getSigningSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyOAuthCode(code: string): OAuthCodePayload | null {
  const parts = code.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(body)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as OAuthCodePayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!parsed.userId || !parsed.redirectUri) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyPkceS256(
  codeVerifier: string,
  codeChallenge: string
): boolean {
  const digest = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const a = Buffer.from(digest);
  const b = Buffer.from(codeChallenge);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function getPublicOrigin(request: Request): string {
  const url = new URL(request.url);
  const fwdHost = request.headers.get("x-forwarded-host");
  const fwdProto = request.headers.get("x-forwarded-proto") ?? "https";
  if (fwdHost && !fwdHost.includes("localhost")) {
    return `${fwdProto}://${fwdHost}`;
  }
  return url.origin;
}
