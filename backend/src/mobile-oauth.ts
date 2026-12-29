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

export async function mobileOAuthIdentity(request: Request, env: MobileOAuthEnv): Promise<string | null> {
  const clientId = env.CLERK_MOBILE_OAUTH_CLIENT_ID?.trim();
  const publishableKey = env.CLERK_MOBILE_OAUTH_PUBLISHABLE_KEY?.trim();
  const secretKey = env.CLERK_SECRET_KEY?.trim();
  const { origin: audience, pathname } = new URL(request.url);
  const bearer = request.headers.get("Authorization");
  if (!clientId || !publishableKey?.startsWith("pk_test_") || !secretKey?.startsWith("sk_test_") || !env.CLERK_JWT_KEY ||
      audience !== "https://sonolii-api.g57cydy6ks.workers.dev" ||
      !bearer?.startsWith("Bearer ") || bearer.slice(7).trim().split(".").length !== 3 ||
      !isMobileRecordingRoute(request.method, pathname)) {
    return null;
  }

  try {
    const clerk = createClerkClient({ publishableKey, secretKey, jwtKey: env.CLERK_JWT_KEY, telemetry: { disabled: true } });
    const state = await clerk.authenticateRequest(request, { acceptsToken: "oauth_token", audience });
    const auth = state.toAuth();
    return state.isAuthenticated && auth.tokenType === "oauth_token" && auth.clientId === clientId
      ? auth.userId
      : null;
  } catch {
    return null;
  }
}
