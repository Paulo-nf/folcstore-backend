import 'dotenv/config';
import { z } from 'zod';

export const env = z.object({
  REDIS_URL: z.string().url().refine(value => /^rediss?:\/\//.test(value), 'Use redis:// ou rediss://').optional(),
  CACHE_CATALOGO_TTL_SEGUNDOS: z.coerce.number().int().min(1).max(300).default(60),
  RECOMMENDER_URL: z.string().url().default('http://127.0.0.1:3004'),
  RECOMMENDER_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(15000),
  PORT: z.coerce.number().int().min(1).max(65535).default(3003),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  // Tentativas de cadastro + login por IP a cada 15 minutos.
  AUTH_RATE_LIMIT: z.coerce.number().int().min(1).max(10000).default(30),
}).parse(process.env);
