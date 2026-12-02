import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import type { FiltrosProduto } from '../validators/produto.schema';

const include = {
  categoria: true,
  artesao: { select: { id: true, nome: true } },
};

// No PostgreSQL o contains diferencia maiúsculas; o SQLite (LIKE) já ignora maiúsculas em ASCII
// e não aceita a opção mode.
const ignorarMaiusculas = /^postgres(ql)?:/i.test(env.DATABASE_URL);
const contem = (valor?: string): Prisma.StringFilter | undefined =>
  valor ? { contains: valor, ...(ignorarMaiusculas && { mode: 'insensitive' as const }) } : undefined;

const ordenacoes: Record<FiltrosProduto['ordenar'], Prisma.ProdutoOrderByWithRelationInput[]> = {
  recentes: [{ criadoEm: 'desc' }, { id: 'asc' }],
  preco_asc: [{ precoCentavos: 'asc' }, { id: 'asc' }],
  preco_desc: [{ precoCentavos: 'desc' }, { id: 'asc' }],
  titulo: [{ titulo: 'asc' }, { id: 'asc' }],
};

function filtroCatalogo(f: FiltrosProduto): Prisma.ProdutoWhereInput {
  return {
    ativo: true, categoriaId: f.categoriaId, idArtesao: f.idArtesao, tipo: f.tipo,
    tecnica: contem(f.tecnica), regiaoProducao: contem(f.regiao), materiaPrima: contem(f.materiaPrima),
    precoCentavos: f.precoMinCentavos !== undefined || f.precoMaxCentavos !== undefined
      ? { gte: f.precoMinCentavos, lte: f.precoMaxCentavos } : undefined,
    quantidadeEstoque: f.disponivel ? { gt: 0 } : undefined,
    OR: f.busca ? [{ titulo: contem(f.busca) }, { descricao: contem(f.busca) }] : undefined,
  };
}

export const produtoRepository = {
  listar: (filtros: FiltrosProduto) => {
    const where = filtroCatalogo(filtros);
    return prisma.$transaction([
      prisma.produto.findMany({ where, include, orderBy: ordenacoes[filtros.ordenar],
        skip: (filtros.pagina - 1) * filtros.limite, take: filtros.limite }),
      prisma.produto.count({ where }),
    ]);
  },
  buscarPorId: (id: string) => prisma.produto.findUnique({ where: { id }, include }),
  criar: (data: Prisma.ProdutoUncheckedCreateInput) => prisma.$transaction(async db => {
    const produto = await db.produto.create({ data, include });
    await db.versaoCatalogo.update({ where: { id: 1 }, data: { versao: { increment: 1 } } });
    return produto;
  }),
  atualizar: (id: string, data: Prisma.ProdutoUncheckedUpdateInput) =>
    prisma.$transaction(async db => {
      const produto = await db.produto.update({ where: { id }, data, include });
      await db.versaoCatalogo.update({ where: { id: 1 }, data: { versao: { increment: 1 } } });
      return produto;
    }),
  /** Muda a cada alteração de produto ou estoque; entra na chave do cache do catálogo. */
  versaoCatalogo: async () => (await prisma.versaoCatalogo.findUniqueOrThrow({ where: { id: 1 } })).versao,
  buscarCategoria: (id: string) => prisma.categoria.findUnique({ where: { id } }),
  listarCategorias: () => prisma.categoria.findMany({ orderBy: { nome: 'asc' } }),
};
