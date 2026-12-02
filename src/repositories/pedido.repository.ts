import { prisma } from '../config/prisma';

const comprador = { select: { nome: true } };

export const pedidoRepository = {
  /** Pedidos com itens do artesão; cada pedido traz só os itens dele. */
  listarVendasDoArtesao: (idArtesao: string) => prisma.pedido.findMany({
    where: { itens: { some: { idArtesao } } },
    include: { itens: { where: { idArtesao } }, comprador },
    orderBy: { criadoEm: 'desc' }, take: 100,
  }),
  listarTodos: () => prisma.pedido.findMany({
    include: { itens: true, comprador }, orderBy: { criadoEm: 'desc' }, take: 100,
  }),
};
