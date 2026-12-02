import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

const comprador = { select: { nome: true } };
const comCompradorDoPedido = { pedido: { select: { compradorId: true } } };

export const pedidoRepository = {
  listarDoComprador: (compradorId: string) => prisma.pedido.findMany({
    where: { compradorId }, include: { itens: { include: { avaliacao: { select: { id: true } } } } },
    orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }], take: 100,
  }),
  /** Pedidos com itens do artesão; cada pedido traz só os itens dele. */
  listarVendasDoArtesao: (idArtesao: string) => prisma.pedido.findMany({
    where: { itens: { some: { idArtesao } } },
    include: { itens: { where: { idArtesao } }, comprador },
    orderBy: { criadoEm: 'desc' }, take: 100,
  }),
  listarTodos: () => prisma.pedido.findMany({
    include: { itens: true, comprador }, orderBy: { criadoEm: 'desc' }, take: 100,
  }),

  buscarItem: (id: string) => prisma.itemPedido.findUnique({ where: { id } }),
  buscarItemComComprador: (id: string) => prisma.itemPedido.findUnique({ where: { id }, include: comCompradorDoPedido }),
  /**
   * Atualiza o item só se ele ainda cumprir a condição (por exemplo, a situação de entrega esperada).
   * A condição vai no próprio UPDATE, então duas requisições simultâneas não alteram o item duas vezes.
   * Devolve false se nenhuma linha mudou.
   */
  async atualizarItemSe(condicao: Prisma.ItemPedidoWhereInput & { id: string }, data: Prisma.ItemPedidoUpdateManyMutationInput) {
    const { count } = await prisma.itemPedido.updateMany({ where: condicao, data });
    return count > 0;
  },
};
