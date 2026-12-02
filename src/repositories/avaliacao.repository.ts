import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

const comNomeDoComprador = { comprador: { select: { nome: true } } };

export type AvaliacaoComComprador = Prisma.AvaliacaoGetPayload<{ include: typeof comNomeDoComprador }>;

export const avaliacaoRepository = {
  listar: (filtro: { idArtesao?: string; produtoId?: string }) => prisma.avaliacao.findMany({
    where: filtro, include: comNomeDoComprador, orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }], take: 100,
  }),
  /** Lança P2002 se o item já foi avaliado (itemPedidoId é único). */
  criar: (data: Prisma.AvaliacaoUncheckedCreateInput) => prisma.avaliacao.create({ data, include: comNomeDoComprador }),
  mediaPorArtesao: (ids: string[]) => prisma.avaliacao.groupBy({
    by: ['idArtesao'], where: { idArtesao: { in: ids } }, _avg: { nota: true }, _count: true,
  }),
};
