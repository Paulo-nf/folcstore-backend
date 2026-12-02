import { z } from 'zod';

export const recomendacaoSchema = z.object({
  produtoId: z.string().uuid(), limite: z.coerce.number().int().min(1).max(20).default(4),
  modo: z.enum(['sequencial', 'paralelo']).default('sequencial'),
}).strict();

export const recomendacaoLoteSchema = recomendacaoSchema.omit({ produtoId: true });
