import { Router } from 'express';
import * as compra from '../controllers/compra.controller';
import { recomendar, recomendarLote } from '../controllers/recomendacao.controller';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import * as auth from '../controllers/auth.controller';
import * as produto from '../controllers/produto.controller';
import { autenticar, permitirPerfis } from '../middlewares/auth.middleware';
import * as artesao from '../controllers/artesao.controller';
import * as avaliacao from '../controllers/avaliacao.controller';
import * as saude from '../controllers/saude.controller';

export const routes = Router();
const comprador = [autenticar, permitirPerfis('COMPRADOR')];
routes.get('/carrinho', ...comprador, compra.buscarCarrinho);
routes.put('/carrinho/itens/:produtoId', ...comprador, compra.definirItem);
routes.delete('/carrinho/itens/:produtoId', ...comprador, compra.removerItem);
routes.delete('/carrinho', ...comprador, compra.limparCarrinho);
routes.post('/pedidos', ...comprador, compra.checkout);
routes.get('/pedidos', ...comprador, compra.pedidos);
routes.patch('/pedidos/itens/:id/recebimento', ...comprador, compra.recebimento);
routes.get('/artesao/pedidos', autenticar, permitirPerfis('ARTESAO'), compra.vendas);
routes.patch('/artesao/pedidos/itens/:id/postagem', autenticar, permitirPerfis('ARTESAO'), compra.postagem);
routes.get('/admin/pedidos', autenticar, permitirPerfis('ADMIN'), compra.todosPedidos);
routes.get('/artesaos', artesao.listar);
routes.get('/artesaos/:id', artesao.buscar);
routes.get('/avaliacoes', avaliacao.listar);
routes.post('/avaliacoes', ...comprador, avaliacao.criar);
routes.get('/enderecos', ...comprador, compra.enderecos);
routes.post('/enderecos', ...comprador, compra.adicionarEndereco);
routes.delete('/enderecos/:id', ...comprador, compra.removerEndereco);
const limiteAuth = rateLimit({
  windowMs: 15 * 60 * 1000, limit: env.AUTH_RATE_LIMIT,
  standardHeaders: 'draft-8', legacyHeaders: false,
  message: { erro: 'Muitas tentativas. Aguarde 15 minutos.' },
});

routes.get('/health', saude.verificar);
routes.post('/auth/register', limiteAuth, auth.registrar);
routes.post('/auth/login', limiteAuth, auth.entrar);
routes.get('/auth/me', autenticar, auth.perfil);
routes.get('/categorias', produto.categorias);
routes.get('/recomendacoes', rateLimit({ windowMs: 60000, limit: 60 }), recomendar);
routes.post('/recomendacoes/lote', autenticar, permitirPerfis('ARTESAO'),
  rateLimit({ windowMs: 60000, limit: 6 }), recomendarLote);
routes.get('/produtos', produto.listar);
routes.get('/produtos/:id', produto.buscar);
routes.post('/produtos', autenticar, permitirPerfis('ARTESAO'), produto.criar);
routes.put('/produtos/:id', autenticar, permitirPerfis('ARTESAO'), produto.atualizar);
routes.delete('/produtos/:id', autenticar, permitirPerfis('ARTESAO'), produto.excluir);
