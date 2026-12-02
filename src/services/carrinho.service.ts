import { compraRepository as repo, lerCarrinho, transacaoCompra } from '../repositories/compra.repository';
import { AppError } from '../errors/AppError';

export const carrinhoService = {
  buscar: (compradorId: string) => transacaoCompra(compradorId, db => lerCarrinho(db, compradorId)),
  async definirItem(compradorId: string, produtoId: string, quantidade: number) {
    return transacaoCompra(compradorId, async db => {
      const produto = await repo.buscarProduto(db, produtoId);
      if (!produto || !produto.ativo) throw new AppError(404, 'Produto não disponível');
      if (produto.quantidadeEstoque < quantidade) throw new AppError(409, 'Quantidade acima do estoque disponível');
      const existente = await repo.buscarItemCarrinho(db, compradorId, produtoId);
      if (!existente && await repo.contarItensCarrinho(db, compradorId) >= 50) {
        throw new AppError(422, 'Limite de 50 produtos por carrinho');
      }
      await repo.salvarItemCarrinho(db, compradorId, produtoId, quantidade);
      await repo.incrementarVersaoCarrinho(db, compradorId);
      return lerCarrinho(db, compradorId);
    });
  },
  async remover(compradorId: string, produtoId?: string) {
    return transacaoCompra(compradorId, async db => {
      await repo.removerItensCarrinho(db, compradorId, produtoId);
      await repo.incrementarVersaoCarrinho(db, compradorId);
      return lerCarrinho(db, compradorId);
    });
  },
};
