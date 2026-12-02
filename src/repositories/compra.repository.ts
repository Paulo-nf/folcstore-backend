import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

export type BancoCompra = Prisma.TransactionClient;
export const incluirProduto = {
  produto: { include: { categoria: true, artesao: { select: { id: true, nome: true } } } },
};

// Bloqueia as escritas no SQLite e a linha do comprador no PostgreSQL.
// O bloqueio vem antes das leituras do carrinho.
export async function transacaoCompra<T>(compradorId: string, operacao: (db: BancoCompra) => Promise<T>) {
  return prisma.$transaction(async db => {
    await db.$executeRaw`UPDATE "Usuario" SET "id" = "id" WHERE "id" = ${compradorId}`;
    return operacao(db);
  }, { maxWait: 10000, timeout: 15000 });
}

export async function lerCarrinho(db: BancoCompra, compradorId: string) {
  const usuario = await db.usuario.findUniqueOrThrow({ where: { id: compradorId } });
  const itens = await db.itemCarrinho.findMany({
    where: { compradorId }, include: incluirProduto, orderBy: { produtoId: 'asc' },
  });
  return {
    versao: usuario.versaoCarrinho,
    itens: itens.map(item => ({ produto: item.produto, quantidade: item.quantidade,
      subtotalCentavos: item.produto.precoCentavos * item.quantidade })),
    totalCentavos: itens.reduce((total, item) => total + item.produto.precoCentavos * item.quantidade, 0),
  };
}

// Consultas usadas dentro de transacaoCompra: todas recebem o cliente da transação.
export const compraRepository = {
  buscarUsuario: (db: BancoCompra, id: string) => db.usuario.findUniqueOrThrow({ where: { id } }),
  incrementarVersaoCarrinho: (db: BancoCompra, compradorId: string) =>
    db.usuario.update({ where: { id: compradorId }, data: { versaoCarrinho: { increment: 1 } } }),
  incrementarVersaoCatalogo: (db: BancoCompra) =>
    db.versaoCatalogo.update({ where: { id: 1 }, data: { versao: { increment: 1 } } }),

  buscarProduto: (db: BancoCompra, id: string) => db.produto.findUnique({ where: { id } }),
  /** Só baixa se o produto está ativo e tem estoque; devolve false caso contrário. */
  async baixarEstoque(db: BancoCompra, produtoId: string, quantidade: number) {
    const { count } = await db.produto.updateMany({
      where: { id: produtoId, ativo: true, quantidadeEstoque: { gte: quantidade } },
      data: { quantidadeEstoque: { decrement: quantidade } },
    });
    return count === 1;
  },

  buscarItemCarrinho: (db: BancoCompra, compradorId: string, produtoId: string) =>
    db.itemCarrinho.findUnique({ where: { compradorId_produtoId: { compradorId, produtoId } } }),
  contarItensCarrinho: (db: BancoCompra, compradorId: string) => db.itemCarrinho.count({ where: { compradorId } }),
  salvarItemCarrinho: (db: BancoCompra, compradorId: string, produtoId: string, quantidade: number) =>
    db.itemCarrinho.upsert({
      where: { compradorId_produtoId: { compradorId, produtoId } },
      update: { quantidade }, create: { compradorId, produtoId, quantidade },
    }),
  /** Sem produtoId, esvazia o carrinho. */
  removerItensCarrinho: (db: BancoCompra, compradorId: string, produtoId?: string) =>
    db.itemCarrinho.deleteMany({ where: { compradorId, produtoId } }),
  itensParaCheckout: (db: BancoCompra, compradorId: string) =>
    db.itemCarrinho.findMany({ where: { compradorId }, include: { produto: true }, orderBy: { produtoId: 'asc' } }),

  buscarEnderecoDoUsuario: (db: BancoCompra, id: string, usuarioId: string) =>
    db.endereco.findFirst({ where: { id, usuarioId } }),
  buscarPedidoPorChave: (db: BancoCompra, compradorId: string, chaveIdempotencia: string) =>
    db.pedido.findUnique({ where: { compradorId_chaveIdempotencia: { compradorId, chaveIdempotencia } }, include: { itens: true } }),
  criarPedido: (db: BancoCompra, data: Prisma.PedidoUncheckedCreateInput) =>
    db.pedido.create({ data, include: { itens: true } }),
};
