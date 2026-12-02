import { z } from 'zod';

export const produtoSchema = z.object({
  titulo: z.string().trim().min(3).max(150),
  descricao: z.string().trim().min(10).max(3000),
  tecnica: z.string().trim().min(2).max(100),
  regiaoProducao: z.string().trim().min(2).max(100),
  categoriaId: z.string().uuid(),
  precoCentavos: z.number().int().positive().max(100000000),
  quantidadeEstoque: z.number().int().min(0).max(1000000),
  tipo: z.enum(['UNICO', 'LOTE']),
  sku: z.string().max(100).default(''),
  materiaPrima: z.string().max(200).default(''),
  guiaCuidados: z.string().max(3000).default(''),
  prazoProducao: z.number().int().min(0).max(365).default(0),
  dimensoes: z.object({ altura: z.number().nonnegative(), largura: z.number().nonnegative(),
    profundidade: z.number().nonnegative(), peso: z.number().nonnegative() }).optional(),
  galeriaImagens: z.array(z.string().max(2000).refine(url => url.startsWith('/') && !url.startsWith('//') || /^https?:\/\//i.test(url), 'URL de imagem inválida')).max(10).default([]),
}).strict().refine(p => p.tipo !== 'UNICO' || p.quantidadeEstoque <= 1, {
  message: 'Peça única deve ter estoque 0 ou 1', path: ['quantidadeEstoque'],
});

const precoFiltro = z.coerce.number().int().min(0).max(100000000).optional();

export const filtrosSchema = z.object({
  pagina: z.coerce.number().int().min(1).max(1000000).default(1),
  limite: z.coerce.number().int().min(1).max(50).default(12),
  busca: z.string().trim().max(150).optional(),
  categoriaId: z.string().uuid().optional(),
  tecnica: z.string().trim().max(100).optional(),
  regiao: z.string().trim().max(100).optional(),
  materiaPrima: z.string().trim().max(200).optional(),
  tipo: z.enum(['UNICO', 'LOTE']).optional(),
  precoMinCentavos: precoFiltro,
  precoMaxCentavos: precoFiltro,
  // Query string só traz texto: "true" mostra apenas produtos com estoque.
  disponivel: z.enum(['true', 'false']).transform(valor => valor === 'true').optional(),
  ordenar: z.enum(['recentes', 'preco_asc', 'preco_desc', 'titulo']).default('recentes'),
  idArtesao: z.string().uuid().optional(),
}).strict().refine(f => f.precoMinCentavos === undefined || f.precoMaxCentavos === undefined || f.precoMinCentavos <= f.precoMaxCentavos, {
  message: 'O preço mínimo não pode ser maior que o máximo.', path: ['precoMinCentavos'],
});

export type FiltrosProduto = z.infer<typeof filtrosSchema>;

export { idSchema } from './comum.schema';
