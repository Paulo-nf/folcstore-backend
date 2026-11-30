import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';
import { avaliacaoSchema, filtroAvaliacoesSchema } from '../validators/avaliacao.schema';
import { SITUACAO } from './entrega.service';

type AvaliacaoComComprador = Awaited<ReturnType<typeof buscar>>[number];
const buscar = (where: object) => prisma.avaliacao.findMany({
  where, include: { comprador: { select: { nome: true } } }, orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }], take: 100,
});

/** Formato público: mesmo contrato que o frontend usava no json-server. */
function publica(a: AvaliacaoComComprador) {
  return { id: a.id, idItemPedido: a.itemPedidoId, idProduto: a.produtoId, idArtesao: a.idArtesao,
    nomeComprador: a.comprador.nome, nota: a.nota, comentario: a.comentario, data: a.criadoEm };
}

export const avaliacaoService = {
  /** Só o comprador do item, depois da entrega, e uma única vez. Produto e artesão vêm do item. */
  async criar(compradorId: string, dados: z.infer<typeof avaliacaoSchema>) {
    const item = await prisma.itemPedido.findUnique({ where: { id: dados.itemPedidoId }, include: { pedido: { select: { compradorId: true } } } });
    if (!item || item.pedido.compradorId !== compradorId) throw new AppError(404, 'Pedido não encontrado');
    if (item.situacaoEntrega !== SITUACAO.ENTREGUE) throw new AppError(409, 'Só é possível avaliar depois de confirmar o recebimento.');
    const criada = await prisma.avaliacao.create({
      data: { itemPedidoId: item.id, compradorId, produtoId: item.produtoId, idArtesao: item.idArtesao, nota: dados.nota, comentario: dados.comentario },
      include: { comprador: { select: { nome: true } } },
    }).catch(error => {
      if (error?.code === 'P2002') throw new AppError(409, 'Este pedido já foi avaliado.');
      throw error;
    });
    return publica(criada);
  },

  async listar(filtros: z.infer<typeof filtroAvaliacoesSchema>) {
    if (!filtros.idArtesao && !filtros.idProduto) throw new AppError(400, 'Informe idArtesao ou idProduto');
    return (await buscar({ idArtesao: filtros.idArtesao, produtoId: filtros.idProduto })).map(publica);
  },

  /** Média (0–10) e total de avaliações por artesão. */
  async reputacao(ids: string[]) {
    const grupos = await prisma.avaliacao.groupBy({ by: ['idArtesao'], where: { idArtesao: { in: ids } }, _avg: { nota: true }, _count: true });
    return new Map(grupos.map(g => [g.idArtesao, { notaMedia: Math.round((g._avg.nota ?? 0) * 10) / 10, totalAvaliacoes: g._count }]));
  },
};
