// realtime durable object — per-workspace sse feed with heartbeats; broadcasts standup events to subscribers
import { realtimeStandupEventSchema } from "@teamos/contracts";

type Env = {
  WORKSPACE_FEED: DurableObjectNamespace;
  REALTIME_SECRET?: string;
};

type Client = {
  controller: ReadableStreamDefaultController;
};

const encoder = new TextEncoder();
const HEARTBEAT_MS = 25_000;

function json(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
}

function authorized(request: Request, url: URL, env: Env): boolean {
  if (!env.REALTIME_SECRET) return false;
  return (
    request.headers.get("x-internal-secret") === env.REALTIME_SECRET ||
    url.searchParams.get("token") === env.REALTIME_SECRET
  );
}

export class WorkspaceFeed implements DurableObject {
  private clients = new Set<Client>();
  private heartbeat?: ReturnType<typeof setInterval>;

  constructor(private state: DurableObjectState, private env: Env) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type, authorization",
        },
      });
    }

    if (!authorized(request, url, this.env)) {
      return json({ error: "Unauthorized" }, { status: 401 });
    }

    if (url.pathname.endsWith("/events")) {
      let client: Client | undefined;
      const stream = new ReadableStream({
        start: (controller) => {
          client = { controller };
          this.clients.add(client);
          controller.enqueue(encoder.encode("event: ready\ndata: {}\n\n"));
          this.ensureHeartbeat();
        },
        cancel: () => {
          if (client) {
            this.clients.delete(client);
          }
          this.maybeStopHeartbeat();
        },
      });

      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          "connection": "keep-alive",
          "access-control-allow-origin": "*",
        },
      });
    }

    if (request.method === "POST" && url.pathname.endsWith("/standups")) {
      const parsed = realtimeStandupEventSchema.safeParse(await request.json());
      if (!parsed.success) {
        return json({ error: "Invalid realtime standup event", issues: parsed.error.issues }, { status: 400 });
      }
      this.broadcast({ type: "standup.created", payload: parsed.data });
      return json({ ok: true });
    }

    return json({ error: "Not found" }, { status: 404 });
  }

  private broadcast(event: unknown) {
    this.send(encoder.encode(`event: message\ndata: ${JSON.stringify(event)}\n\n`));
  }

  private send(frame: Uint8Array) {
    const dead: Client[] = [];
    for (const client of this.clients) {
      try {
        client.controller.enqueue(frame);
      } catch {
        dead.push(client);
      }
    }
    for (const client of dead) {
      this.clients.delete(client);
    }
    this.maybeStopHeartbeat();
  }

  private ensureHeartbeat() {
    if (this.heartbeat || this.clients.size === 0) return;
    this.heartbeat = setInterval(() => {
      this.send(encoder.encode(": keep-alive\n\n"));
    }, HEARTBEAT_MS);
  }

  private maybeStopHeartbeat() {
    if (this.heartbeat && this.clients.size === 0) {
      clearInterval(this.heartbeat);
      this.heartbeat = undefined;
    }
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const workspaceId = url.searchParams.get("workspaceId") ?? "demo";
    const id = env.WORKSPACE_FEED.idFromName(workspaceId);
    return env.WORKSPACE_FEED.get(id).fetch(request);
  },
};
