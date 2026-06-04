// better-auth server config — email+password + google oauth, jwt plugin; drizzle (neon) when DATABASE_URL is set, else in-memory. "jwkss" is aliased to the real jwks table because usePlural over-pluralizes the jwt plugin model name
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { memoryAdapter } from "@better-auth/memory-adapter";
import { createDb } from "@teamos/db";
import * as schema from "@teamos/db/schema";

const memoryDb: Record<string, any[]> = {
  user: [],
  session: [],
  account: [],
  verification: [],
  jwks: [],
  jwkss: [],
};
const databaseUrl = process.env.DATABASE_URL;
const jwtIssuer = process.env.BETTER_AUTH_JWT_ISSUER || process.env.BETTER_AUTH_URL;
const jwtAudience = process.env.BETTER_AUTH_JWT_AUDIENCE || undefined;

const adapterSchema = Object.assign({}, schema, { jwkss: schema.jwks });

const database = databaseUrl
  ? drizzleAdapter(createDb(databaseUrl), { provider: "pg", schema: adapterSchema, usePlural: true })
  : memoryAdapter(memoryDb);

export const auth = betterAuth({
  appName: "TeamOS",
  basePath: "/api/auth",
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : [],
  database,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
  plugins: [
    jwt({
      jwt: {
        issuer: jwtIssuer,
        audience: jwtAudience,
        definePayload: ({ user }) => ({
          email: user.email,
          name: user.name,
        }),
      },
    }),
    nextCookies(),
  ],
});
