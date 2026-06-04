// api worker entry — health check, auth gate, repository wiring, route dispatch
import { createDb } from "@teamos/db";
import type { Env } from "./env";
import { corsJson, handlePreflight } from "./middleware/cors";
import { verifyBetterAuthToken } from "./middleware/auth";
import { Router } from "./router";
import { postgresRepository } from "./repo/postgres";
import { memoryRepository } from "./repo/memory";
import { workspaceRoutes } from "./routes/workspaces";
import { standupRoutes } from "./routes/standups";
import { researchRoutes } from "./routes/research";
import { backlogRoutes } from "./routes/backlog";
import { digestRoutes } from "./routes/digests";

const router = new Router();
workspaceRoutes(router);
standupRoutes(router);
researchRoutes(router);
backlogRoutes(router);
digestRoutes(router);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const preflight = handlePreflight(request);
    if (preflight) return preflight;

    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return corsJson({ ok: true, service: "teamos-api" });
    }

    const queryToken = url.pathname === "/standups/stream" ? url.searchParams.get("token") : null;
    const authHeader =
      request.headers.get("authorization") ?? (queryToken ? `Bearer ${queryToken}` : null);
    const user = await verifyBetterAuthToken(authHeader, {
      jwksUrl: env.BETTER_AUTH_JWKS_URL,
      issuer: env.BETTER_AUTH_JWT_ISSUER,
      audience: env.BETTER_AUTH_JWT_AUDIENCE,
    });
    if (!user) {
      return corsJson({ error: "Unauthorized" }, { status: 401 });
    }

    const repo = env.DATABASE_URL ? postgresRepository(createDb(env.DATABASE_URL)) : memoryRepository;

    try {
      const response = await router.handle({ request, url, env, user, repo });
      return response ?? corsJson({ error: "Route not found" }, { status: 404 });
    } catch {
      return corsJson({ error: "Internal Server Error" }, { status: 500 });
    }
  },
};
