import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  // Optional until the Google Cloud OAuth client exists; /auth/google answers 503 without them
  GOOGLE_CLIENT_ID: z.string().optional().transform((v) => v || undefined),
  GOOGLE_CLIENT_SECRET: z.string().optional().transform((v) => v || undefined),
  GOOGLE_CALLBACK_URL: z.url().default("http://localhost:4000/api/v1/auth/google/callback"),
  CLIENT_AUTH_CALLBACK_URL: z.url().default("http://localhost:3000/auth/callback"),
  // Optional until the key exists; AI features answer 503 without it
  GEMINI_API_KEY: z.string().optional().transform((v) => v || undefined),
  GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  GEMINI_VOICE_MODEL: z.string().min(1).default("gemini-4-live"),
  GEMINI_VOICE_NAME: z.string().min(1).default("Puck"),
  AI_DAILY_BUDGET_USD: z.coerce.number().positive().default(2),
  // Optional until the Cloudinary account exists; PDF builds and downloads answer 503 without them
  CLOUDINARY_CLOUD_NAME: z.string().optional().transform((v) => v || undefined),
  CLOUDINARY_API_KEY: z.string().optional().transform((v) => v || undefined),
  CLOUDINARY_API_SECRET: z.string().optional().transform((v) => v || undefined),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

const config = {
  node_env: parsed.data.NODE_ENV,
  port: parsed.data.PORT,
  cors_origin: parsed.data.CORS_ORIGIN,
  database_url: parsed.data.DATABASE_URL,
  jwt_access_secret: parsed.data.JWT_ACCESS_SECRET,
  redis_url: parsed.data.REDIS_URL,
  google: {
    client_id: parsed.data.GOOGLE_CLIENT_ID,
    client_secret: parsed.data.GOOGLE_CLIENT_SECRET,
    callback_url: parsed.data.GOOGLE_CALLBACK_URL,
  },
  client_auth_callback_url: parsed.data.CLIENT_AUTH_CALLBACK_URL,
  ai: {
    gemini_api_key: parsed.data.GEMINI_API_KEY,
    gemini_model: parsed.data.GEMINI_MODEL,
    gemini_voice_model: parsed.data.GEMINI_VOICE_MODEL,
    gemini_voice_name: parsed.data.GEMINI_VOICE_NAME,
    daily_budget_usd: parsed.data.AI_DAILY_BUDGET_USD,
  },
  cloudinary: {
    cloud_name: parsed.data.CLOUDINARY_CLOUD_NAME,
    api_key: parsed.data.CLOUDINARY_API_KEY,
    api_secret: parsed.data.CLOUDINARY_API_SECRET,
  },
  access_token_ttl: "15m",
  refresh_token_ttl_ms: 14 * 24 * 60 * 60 * 1000,
};

export default config;
