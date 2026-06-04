// verifies better-auth jwts via remote jwks; always fails closed when there is no valid token
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface AuthUser {
  authUserId: string;
  email: string;
}

type VerifyOptions = {
  jwksUrl?: string;
  issuer?: string;
  audience?: string;
};

let jwksUrlCache: string | null = null;
let jwksSet: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(jwksUrl: string) {
  if (!jwksSet || jwksUrlCache !== jwksUrl) {
    jwksUrlCache = jwksUrl;
    jwksSet = createRemoteJWKSet(new URL(jwksUrl));
  }
  return jwksSet;
}

export async function verifyBetterAuthToken(
  authHeader: string | null,
  options: VerifyOptions,
): Promise<AuthUser | null> {
  const { jwksUrl, issuer, audience } = options;

  if (!jwksUrl) {
    return null;
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice("Bearer ".length).trim();

  try {
    const jwks = getJwks(jwksUrl);
    const { payload } = await jwtVerify(token, jwks, {
      issuer: issuer || undefined,
      audience: audience || undefined,
    });

    if (!payload.sub || typeof payload.sub !== "string") {
      return null;
    }

    const email =
      typeof payload.email === "string"
        ? payload.email
        : typeof (payload as any).user?.email === "string"
          ? (payload as any).user.email
          : "mira@teamos.dev";

    return { authUserId: payload.sub, email };
  } catch {
    return null;
  }
}
