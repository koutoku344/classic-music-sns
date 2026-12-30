import { createClerkClient } from "@clerk/backend";

export interface MobileOAuthEnv {
  CLERK_JWT_KEY: string;
  CLERK_SECRET_KEY?: string;
  CLERK_MOBILE_OAUTH_CLIENT_ID?: string;
  CLERK_MOBILE_OAUTH_PUBLISHABLE_KEY?: string;
}

function isMobileRecordingRoute(method: string, pathname: string): boolean {
  return (method === "GET" && pathname === "/auth-check") ||
    (method === "POST" && (pathname === "/media/upload" ||
      /^\/media\/[0-9a-f-]{36}\/(complete|read-url)$/i.test(pathname)));
}

// Inspect only claim shape on rejected requests. These values never grant access.
function rejectedTokenReason(bearer: string, audience: string): string {
  try {
    const [header, payload] = bearer.slice(7).trim().split(".");
    const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    const { typ } = decode(header);
    if (typ !== "at+jwt" && typ !== "application/at+jwt") return "unexpected-token-type";
    const { aud, exp } = decode(payload);
    if (aud == null) return "audience-missing";
    if (aud !== audience && !(Array.isArray(aud) && aud.includes(audience))) return "audience-mismatch";
    if (typeof exp === "number" && exp * 1000 < Date.now() - 5000) return "token-expired";
    return "clerk-verification-rejected";
  } catch {
    return "invalid-token-format";
  }
}

export async function mobileOAuthIdentity(request: Request, env: MobileOAuthEnv): Promise<string | null> {
  const clientId = env.CLERK_MOBILE_OAUTH_CLIENT_ID?.trim();
  const publishableKey = env.CLERK_MOBILE_OAUTH_PUBLISHABLE_KEY?.trim();
  const secretKey = env.CLERK_SECRET_KEY?.trim();
  const { origin: audience, pathname } = new URL(request.url);
  const bearer = request.headers.get("Authorization");
  const report = (reason: string) => {
    if (request.method === "GET" && pathname === "/auth-check") {
      console.warn("mobile-auth rejected:", reason);
    }
    return null;
  };

  if (!isMobileRecordingRoute(request.method, pathname)) return null;
  if (!clientId) return report("worker-oauth-client-id-missing");
  if (!publishableKey) return report("worker-publishable-key-missing");
  if (!publishableKey.startsWith("pk_test_")) return report("worker-publishable-key-not-development");
  if (!secretKey) return report("worker-secret-key-missing");
  if (!secretKey.startsWith("sk_test_")) return report("worker-secret-key-not-development");
  if (!env.CLERK_JWT_KEY) return report("worker-jwt-key-missing");
  if (audience !== "https://sonolii-api.g57cydy6ks.workers.dev") return report("unexpected-api-origin");
  if (!bearer?.startsWith("Bearer ") || bearer.slice(7).trim().split(".").length !== 3) {
    return report("access-token-is-not-a-jwt");
  }

  try {
    const clerk = createClerkClient({ publishableKey, secretKey, jwtKey: env.CLERK_JWT_KEY, telemetry: { disabled: true } });
    const state = await clerk.authenticateRequest(request, { acceptsToken: "oauth_token", audience });
    const auth = state.toAuth();
    if (!state.isAuthenticated || auth.tokenType !== "oauth_token") {
      return report(rejectedTokenReason(bearer, audience));
    }
    if (auth.clientId !== clientId) return report("client-id-mismatch");
    return auth.userId;
  } catch {
    return report("clerk-verification-exception");
  }
}
