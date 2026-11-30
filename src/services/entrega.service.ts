import { prisma } from '../config/prisma';
import { AppError } from '../errors/AppError';

export const SITUACAO = { AGUARDANDO_ENVIO: 'AGUARDANDO_ENVIO', ENVIADO: 'ENVIADO', ENTREGUE: 'ENTREGUE' } as const;

/**
 * Artesão informa o código de rastreio: AGUARDANDO_ENVIO -> ENVIADO.
 * A condição de estado vai no próprio UPDATE, então duas postagens simultâneas não gravam dois códigos.
 */
export async function declararPostagem(artesaoId: string, itemId: string, codigoPostagem: string) {
  const item = await prisma.itemPedido.findUnique({ where: { id: itemId } });
  if (!item || item.idArtesao !== artesaoId) throw new AppError(404, 'Venda não encontrada');
  const { count } = await prisma.itemPedido.updateMany({
    where: { id: itemId, idArtesao: artesaoId, situacaoEntrega: SITUACAO.AGUARDANDO_ENVIO },
    data: { situacaoEntrega: SITUACAO.ENVIADO, codigoPostagem, enviadoEm: new Date() },
  });
  if (!count) throw new AppError(409, 'Esta venda já teve a postagem declarada.');
  return prisma.itemPedido.findUniqueOrThrow({ where: { id: itemId } });
}

/** Comprador confirma o recebimento: ENVIADO -> ENTREGUE. Não é possível pular o envio. */
export async function declararRecebimento(compradorId: string, itemId: string) {
  const item = await prisma.itemPedido.findUnique({ where: { id: itemId }, include: { pedido: { select: { compradorId: true } } } });
  if (!item || item.pedido.compradorId !== compradorId) throw new AppError(404, 'Pedido não encontrado');
  const { count } = await prisma.itemPedido.updateMany({
    where: { id: itemId, situacaoEntrega: SITUACAO.ENVIADO },
    data: { situacaoEntrega: SITUACAO.ENTREGUE, entregueEm: new Date() },
  });
  if (!count) {
    throw new AppError(409, item.situacaoEntrega === SITUACAO.ENTREGUE
      ? 'O recebimento deste pedido já foi confirmado.'
      : 'O pedido ainda não foi enviado pelo artesão.');
  }
  const { pedido: _pedido, ...atual } = await prisma.itemPedido.findUniqueOrThrow({ where: { id: itemId }, include: { pedido: true } });
  return atual;
}
