import { RequestHandler } from 'express';
import { carrinhoService } from '../services/carrinho.service';
import { enderecoService } from '../services/endereco.service';
import { confirmarPedido, listarPedidos, listarTodosPedidos, listarVendasDoArtesao } from '../services/pedido.service';
import { declararPostagem, declararRecebimento } from '../services/entrega.service';
import { idSchema } from '../validators/comum.schema';
import { checkoutSchema, enderecoSchema, itemCarrinhoSchema, postagemSchema } from '../validators/compra.schema';

export const buscarCarrinho: RequestHandler = async (req, res) => { res.json(await carrinhoService.buscar(req.usuario!.id)); };
export const definirItem: RequestHandler = async (req, res) => {
  const { produtoId, quantidade } = itemCarrinhoSchema.parse({ ...req.body, produtoId: req.params.produtoId });
  res.json(await carrinhoService.definirItem(req.usuario!.id, produtoId, quantidade));
};
export const removerItem: RequestHandler = async (req, res) => {
  res.json(await carrinhoService.remover(req.usuario!.id, idSchema.parse(req.params.produtoId)));
};
export const limparCarrinho: RequestHandler = async (req, res) => { res.json(await carrinhoService.remover(req.usuario!.id)); };
export const checkout: RequestHandler = async (req, res) => {
  const chave = idSchema.parse(req.headers['idempotency-key']);
  const resultado = await confirmarPedido(req.usuario!.id, chave, checkoutSchema.parse(req.body));
  res.status(resultado.repetido ? 200 : 201).json(resultado.pedido);
};
export const pedidos: RequestHandler = async (req, res) => { res.json(await listarPedidos(req.usuario!.id)); };
export const vendas: RequestHandler = async (req, res) => { res.json(await listarVendasDoArtesao(req.usuario!.id)); };
export const todosPedidos: RequestHandler = async (_req, res) => { res.json(await listarTodosPedidos()); };
export const enderecos: RequestHandler = async (req, res) => { res.json(await enderecoService.listar(req.usuario!.id)); };
export const adicionarEndereco: RequestHandler = async (req, res) => {
  res.status(201).json(await enderecoService.adicionar(req.usuario!.id, enderecoSchema.parse(req.body)));
};
export const removerEndereco: RequestHandler = async (req, res) => {
  await enderecoService.remover(req.usuario!.id, idSchema.parse(req.params.id));
  res.sendStatus(204);
};
export const postagem: RequestHandler = async (req, res) => {
  const { codigoPostagem } = postagemSchema.parse(req.body);
  res.json(await declararPostagem(req.usuario!.id, idSchema.parse(req.params.id), codigoPostagem));
};
export const recebimento: RequestHandler = async (req, res) => {
  res.json(await declararRecebimento(req.usuario!.id, idSchema.parse(req.params.id)));
};
