// broadcasts a standup event to the realtime durable object — prefers the service binding, falls back to url (best-effort)
import type { Env } from "../env";

export async function broadcastStandup(env: Env, workspaceId: string, payload: unknown): Promise<void> {
  const path = `/standups?workspaceId=${workspaceId}`;
  const init: RequestInit = {
    method: "POST",
    headers: { "content-type": "application/json", "x-internal-secret": env.REALTIME_SECRET ?? "" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(3000),
  };
  try {
    if (env.REALTIME) {
      await env.REALTIME.fetch(new Request(`https://realtime${path}`, init));
    } else {
      await fetch(`${env.REALTIME_URL || "http://localhost:8788"}${path}`, init);
    }
  } catch (e) {
    console.error("Failed to broadcast real-time event through Durable Object:", e);
  }
}
