import { AppError } from '../errors/AppError';
import { pedidoRepository } from '../repositories/pedido.repository';

export const SITUACAO = { AGUARDANDO_ENVIO: 'AGUARDANDO_ENVIO', ENVIADO: 'ENVIADO', ENTREGUE: 'ENTREGUE' } as const;

/**
 * Artesão informa o código de rastreio: AGUARDANDO_ENVIO -> ENVIADO.
 * A condição de estado vai no próprio UPDATE, então duas postagens simultâneas não gravam dois códigos.
 */
export async function declararPostagem(artesaoId: string, itemId: string, codigoPostagem: string) {
  const item = await pedidoRepository.buscarItem(itemId);
  if (!item || item.idArtesao !== artesaoId) throw new AppError(404, 'Venda não encontrada');
  const atualizado = await pedidoRepository.atualizarItemSe(
    { id: itemId, idArtesao: artesaoId, situacaoEntrega: SITUACAO.AGUARDANDO_ENVIO },
    { situacaoEntrega: SITUACAO.ENVIADO, codigoPostagem, enviadoEm: new Date() },
  );
  if (!atualizado) throw new AppError(409, 'Esta venda já teve a postagem declarada.');
  return (await pedidoRepository.buscarItem(itemId))!;
}

/** Comprador confirma o recebimento: ENVIADO -> ENTREGUE. Não é possível pular o envio. */
export async function declararRecebimento(compradorId: string, itemId: string) {
  const item = await pedidoRepository.buscarItemComComprador(itemId);
  if (!item || item.pedido.compradorId !== compradorId) throw new AppError(404, 'Pedido não encontrado');
  const atualizado = await pedidoRepository.atualizarItemSe(
    { id: itemId, situacaoEntrega: SITUACAO.ENVIADO },
    { situacaoEntrega: SITUACAO.ENTREGUE, entregueEm: new Date() },
  );
  if (!atualizado) {
    throw new AppError(409, item.situacaoEntrega === SITUACAO.ENTREGUE
      ? 'O recebimento deste pedido já foi confirmado.'
      : 'O pedido ainda não foi enviado pelo artesão.');
  }
  return (await pedidoRepository.buscarItem(itemId))!;
}
