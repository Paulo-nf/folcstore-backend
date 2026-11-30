import { z } from 'zod';

export const avaliacaoSchema = z.object({
  itemPedidoId: z.string().uuid(),
  nota: z.number().int().min(0, 'A nota vai de 0 a 10.').max(10, 'A nota vai de 0 a 10.'),
  comentario: z.string().trim().min(1, 'Escreva um comentário.').max(2000, 'O comentário deve ter até 2000 caracteres.'),
}).strict();

export const filtroAvaliacoesSchema = z.object({
  idArtesao: z.string().uuid().optional(),
  idProduto: z.string().uuid().optional(),
});
