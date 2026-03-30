// better-auth react client — talks to /api/auth, jwt plugin exposes the token for the worker
import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  basePath: "/api/auth",
  plugins: [jwtClient()],
});
