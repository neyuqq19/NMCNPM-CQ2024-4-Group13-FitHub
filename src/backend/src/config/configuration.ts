export interface AppConfig {
  port: number;
  databaseUrl: string;
  directUrl?: string;
  webOrigins: string[];
  sessionSecret: string;
  nodeEnv: string;
  ai: {
    geminiApiKey: string;
    geminiModel: string;
    timeoutMs: number;
    maxRetries: number;
    rateLimitMax: number;
    rateLimitWindowMs: number;
  };
}

export const getAppConfig = (): AppConfig => ({
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || '',
  directUrl: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  webOrigins: (process.env.WEB_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim()),
  sessionSecret: process.env.SESSION_SECRET || 'fithub-development-session-secret-key-32chars',
  nodeEnv: process.env.NODE_ENV || 'development',
  ai: {
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    timeoutMs: Math.max(1000, Number(process.env.AI_TIMEOUT_MS || 15000)),
    maxRetries: Math.min(2, Math.max(0, Number(process.env.AI_MAX_RETRIES ?? 2))),
    rateLimitMax: Math.max(1, Number(process.env.AI_RATE_LIMIT_MAX || 10)),
    rateLimitWindowMs: Math.max(1000, Number(process.env.AI_RATE_LIMIT_WINDOW_MS || 60000)),
  },
});
