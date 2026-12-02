import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import { compraRepository as repo, transacaoCompra } from '../repositories/compra.repository';
import { pedidoRepository } from '../repositories/pedido.repository';
import { checkoutSchema } from '../validators/compra.schema';

export async function confirmarPedido(compradorId: string, chave: string, dados: z.infer<typeof checkoutSchema>) {
  const hash = createHash('sha256').update(JSON.stringify(dados)).digest('hex');
  return transacaoCompra(compradorId, async db => {
    const existente = await repo.buscarPedidoPorChave(db, compradorId, chave);
    if (existente) {
      if (existente.solicitacaoHash !== hash) throw new AppError(409, 'Chave já usada com outra confirmação');
      return { pedido: existente, repetido: true };
    }
    const usuario = await repo.buscarUsuario(db, compradorId);
    if (usuario.versaoCarrinho !== dados.versaoCarrinho) throw new AppError(409, 'Seu carrinho mudou. Atualize antes de confirmar.');
    const endereco = await repo.buscarEnderecoDoUsuario(db, dados.enderecoId, compradorId);
    if (!endereco) throw new AppError(404, 'Endereço não encontrado');
    const itens = await repo.itensParaCheckout(db, compradorId);
    if (!itens.length) throw new AppError(409, 'Carrinho vazio');
    const total = itens.reduce((soma, item) => soma + item.produto.precoCentavos * item.quantidade, 0);
    if (!Number.isSafeInteger(total) || total > 2147483647) throw new AppError(422, 'Valor do pedido acima do limite');
    if (total !== dados.totalEsperadoCentavos) throw new AppError(409, 'O preço mudou. Atualize o carrinho e confira o total.');
    for (const item of itens) {
      if (!(await repo.baixarEstoque(db, item.produtoId, item.quantidade))) {
        throw new AppError(409, `Estoque insuficiente para ${item.produto.titulo}`);
      }
    }
    const { usuarioId: _usuarioId, ...enderecoEntrega } = endereco;
    const pedido = await repo.criarPedido(db, {
      compradorId, chaveIdempotencia: chave, solicitacaoHash: hash,
      totalCentavos: total, status: 'CONFIRMADO', metodoPagamento: dados.metodoPagamento, enderecoEntrega,
      itens: { create: itens.map(item => ({ produtoId: item.produtoId, quantidade: item.quantidade,
        precoUnitarioCentavos: item.produto.precoCentavos, tituloProduto: item.produto.titulo, idArtesao: item.produto.idArtesao })) },
    });
    await repo.removerItensCarrinho(db, compradorId);
    await repo.incrementarVersaoCarrinho(db, compradorId);
    await repo.incrementarVersaoCatalogo(db);
    return { pedido, repetido: false };
  });
}

export const listarPedidos = (compradorId: string) => pedidoRepository.listarDoComprador(compradorId);
export const listarVendasDoArtesao = (idArtesao: string) => pedidoRepository.listarVendasDoArtesao(idArtesao);
export const listarTodosPedidos = () => pedidoRepository.listarTodos();
