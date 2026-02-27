// cloudflare worker env — db url, auth/jwks config, service bindings and secrets
export type Env = {
  DATABASE_URL: string;
  BETTER_AUTH_JWKS_URL: string;
  BETTER_AUTH_JWT_ISSUER: string;
  BETTER_AUTH_JWT_AUDIENCE: string;
  SCORING_SERVICE_URL: string;
  REALTIME?: Fetcher;
  REALTIME_URL?: string;
  REALTIME_SECRET?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  R2_PUBLIC_URL?: string;
  MAILCHANNELS_URL?: string;
  MAIL_FROM?: string;
  RESEARCH_FILES?: R2Bucket;
  DEV_AUTH_BYPASS?: string;
};
