import { API_BASE_URL } from "@/lib/api/client";

/**
 * Access token শুধু memory-তে রাখা হয় — localStorage/sessionStorage-এ নয়।
 * Better Auth session cookie (httpOnly) থেকে /api/auth/token দিয়ে short-lived JWT আনা হয়।
 */
let cachedToken: { token: string; expiresAt: number } | null = null;
let inflight: Promise<string | null> | null = null;

function decodeExpiry(token: string): number {
  try {
    const payload = token.split(".")[1];
    if (!payload) return 0;
    const decoded = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof decoded.exp === "number" ? decoded.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function clearAccessToken(): void {
  cachedToken = null;
}

export async function getAccessToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expiresAt - 30_000 > Date.now()) {
    return cachedToken.token;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/token`, {
        method: "GET",
        credentials: "include",
      });
      if (!response.ok) {
        cachedToken = null;
        return null;
      }
      const data = (await response.json()) as { token?: unknown };
      if (typeof data.token !== "string" || !data.token) {
        cachedToken = null;
        return null;
      }
      cachedToken = { token: data.token, expiresAt: decodeExpiry(data.token) };
      return data.token;
    } catch {
      cachedToken = null;
      return null;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}
