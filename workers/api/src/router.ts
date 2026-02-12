// minimal path router with :param support, no dependencies
import type { Env } from "./env";
import type { AuthUser } from "./middleware/auth";
import type { Repository } from "./repo/types";

export interface RouteCtx {
  request: Request;
  url: URL;
  env: Env;
  user: AuthUser;
  repo: Repository;
  params: Record<string, string>;
}

type Handler = (c: RouteCtx) => Promise<Response> | Response;

interface Route {
  method: string;
  keys: string[];
  regex: RegExp;
  handler: Handler;
}

export class Router {
  private routes: Route[] = [];

  private register(method: string, path: string, handler: Handler) {
    const keys: string[] = [];
    const pattern = path.replace(/\/:([^/]+)/g, (_m, key: string) => {
      keys.push(key);
      return "/([^/]+)";
    });
    this.routes.push({ method, keys, regex: new RegExp(`^${pattern}$`), handler });
  }

  get(path: string, handler: Handler) {
    this.register("GET", path, handler);
    return this;
  }

  post(path: string, handler: Handler) {
    this.register("POST", path, handler);
    return this;
  }

  async handle(c: Omit<RouteCtx, "params">): Promise<Response | null> {
    for (const route of this.routes) {
      if (route.method !== c.request.method) continue;
      const match = c.url.pathname.match(route.regex);
      if (!match) continue;
      const params: Record<string, string> = {};
      route.keys.forEach((key, i) => {
        params[key] = decodeURIComponent(match[i + 1]);
      });
      return route.handler({ ...c, params });
    }
    return null;
  }
}
