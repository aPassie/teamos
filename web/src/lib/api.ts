// api client — fetches the cloudflare worker, or routes to the localstorage demo; attaches a better-auth jwt
import { authClient } from "./auth-client";
import { demoFetch } from "./demo-api";

const DEFAULT_API_URL = "http://localhost:8787";
const DEMO = process.env.NEXT_PUBLIC_DEMO !== "0";

export async function fetchApi<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (DEMO && typeof window !== "undefined") {
    return demoFetch<T>(path, options);
  }

  const baseUrl = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;
  const url = `${baseUrl}${path}`;

  let token: string | null = null;
  if (typeof window !== "undefined") {
    try {
      const tokenResponse = await authClient.token();
      if (tokenResponse.data?.token) {
        token = tokenResponse.data.token;
      }
      if (tokenResponse.error) {
        console.warn("BetterAuth token retrieval bypassed:", tokenResponse.error);
      }
    } catch (error) {
      console.warn("BetterAuth token retrieval bypassed:", error);
    }
  }

  const headers = new Headers(options.headers);
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!headers.has("content-type") && !isFormData) {
    headers.set("content-type", "application/json");
  }
  if (token) {
    headers.set("authorization", `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error((errorBody as any).message || (errorBody as any).error || `API returned status ${res.status}`);
  }

  return res.json() as Promise<T>;
}
