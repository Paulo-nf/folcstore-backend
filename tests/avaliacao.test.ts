import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type { Express } from 'express';
import type { PrismaClient } from '@prisma/client';

let app: Express, prisma: PrismaClient, pasta: string, categoriaId: string;
before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), 'folcstore-avaliacao-'));
  process.env.DATABASE_URL = `file:${path.join(pasta, 'test.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env: process.env, stdio: 'pipe' });
  ({ app } = await import('../src/app'));
  ({ prisma } = await import('../src/config/prisma'));
  categoriaId = (await prisma.categoria.create({ data: { nome: 'Cerâmica' } })).id;
});
after(async () => {
  await prisma?.$disconnect();
  if (pasta) await rm(pasta, { recursive: true, force: true });
});

const token = (id: string) => jwt.sign({}, process.env.JWT_SECRET!, { subject: id, issuer: 'folcstore-backend', audience: 'folcstore', expiresIn: '1h' });
async function usuario(perfil: 'COMPRADOR' | 'ARTESAO', nome: string = perfil) {
  const u = await prisma.usuario.create({ data: { nome, email: `${randomUUID()}@example.com`, senhaHash: 'x', perfil } });
  return { id: u.id, token: token(u.id) };
}
async function venda(artesao: { id: string }, situacaoEntrega = 'ENTREGUE') {
  const comprador = await usuario('COMPRADOR', 'Cliente Avaliador');
  const produto = await prisma.produto.create({ data: { titulo: 'Vaso', descricao: 'Vaso artesanal de teste', tecnica: 'Barro',
    regiaoProducao: 'Olinda', precoCentavos: 1000, quantidadeEstoque: 1, idArtesao: artesao.id, categoriaId } });
  const pedido = await prisma.pedido.create({ data: { compradorId: comprador.id, totalCentavos: 1000, status: 'CONFIRMADO',
    itens: { create: { produtoId: produto.id, quantidade: 1, precoUnitarioCentavos: 1000, tituloProduto: 'Vaso', idArtesao: artesao.id, situacaoEntrega } } },
  include: { itens: true } });
  return { comprador, produtoId: produto.id, itemId: pedido.itens[0].id };
}
const avaliar = (t: string, itemPedidoId: string, nota = 9, comentario = 'Peça linda e bem embalada.') =>
  request(app).post('/api/avaliacoes').auth(t, { type: 'bearer' }).send({ itemPedidoId, nota, comentario });

test('comprador avalia item entregue uma única vez; pedido passa a indicar a avaliação', async () => {
  const artesao = await usuario('ARTESAO');
  const { comprador, produtoId, itemId } = await venda(artesao);
  const criada = (await avaliar(comprador.token, itemId).expect(201)).body;
  assert.deepEqual({ ...criada, id: undefined, data: undefined },
    { id: undefined, data: undefined, idItemPedido: itemId, idProduto: produtoId, idArtesao: artesao.id, nomeComprador: 'Cliente Avaliador', nota: 9, comentario: 'Peça linda e bem embalada.' });
  assert.match((await avaliar(comprador.token, itemId).expect(409)).body.erro, /já foi avaliado/);
  const pedidos = (await request(app).get('/api/pedidos').auth(comprador.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(pedidos[0].itens[0].avaliacao.id, criada.id);
});

test('não avalia antes da entrega, item de outro comprador nem dados inválidos', async () => {
  const artesao = await usuario('ARTESAO');
  const enviado = await venda(artesao, 'ENVIADO');
  assert.match((await avaliar(enviado.comprador.token, enviado.itemId).expect(409)).body.erro, /confirmar o recebimento/);
  const entregue = await venda(artesao);
  await avaliar(enviado.comprador.token, entregue.itemId).expect(404);
  await avaliar(artesao.token, entregue.itemId).expect(403);
  await request(app).post('/api/avaliacoes').send({ itemPedidoId: entregue.itemId, nota: 5, comentario: 'ok' }).expect(401);
  for (const [nota, comentario] of [[11, 'ok'], [-1, 'ok'], [5.5, 'ok'], [5, '   '], [5, 'x'.repeat(2001)]] as const) {
    await avaliar(entregue.comprador.token, entregue.itemId, nota, comentario).expect(400);
  }
  await request(app).post('/api/avaliacoes').auth(entregue.comprador.token, { type: 'bearer' })
    .send({ itemPedidoId: entregue.itemId, nota: 10, comentario: 'ok', idArtesao: randomUUID() }).expect(400);
});

test('listagem pública por artesão/produto e reputação calculada no perfil do artesão', async () => {
  const artesao = await usuario('ARTESAO', 'Mestre Reputação');
  await prisma.usuario.update({ where: { id: artesao.id }, data: { regiaoProducao: 'Caruaru, PE', biografia: 'Barro desde 1980.' } });
  const a = await venda(artesao), b = await venda(artesao);
  await avaliar(a.comprador.token, a.itemId, 10).expect(201);
  await avaliar(b.comprador.token, b.itemId, 7).expect(201);
  const doArtesao = (await request(app).get('/api/avaliacoes').query({ idArtesao: artesao.id }).expect(200)).body;
  assert.equal(doArtesao.length, 2);
  const doProduto = (await request(app).get('/api/avaliacoes').query({ idProduto: a.produtoId }).expect(200)).body;
  assert.deepEqual(doProduto.map((x: { nota: number }) => x.nota), [10]);
  await request(app).get('/api/avaliacoes').expect(400);
  await request(app).get('/api/avaliacoes').query({ idArtesao: 'x' }).expect(400);
  const perfil = (await request(app).get(`/api/artesaos/${artesao.id}`).expect(200)).body;
  assert.deepEqual(perfil, { id: artesao.id, nome: 'Mestre Reputação', regiaoProducao: 'Caruaru, PE', biografia: 'Barro desde 1980.', notaMedia: 8.5, totalAvaliacoes: 2 });
  const lista = (await request(app).get('/api/artesaos').expect(200)).body;
  assert.equal(lista.find((x: { id: string }) => x.id === artesao.id).totalAvaliacoes, 2);
  assert.equal(lista.every((x: object) => !('email' in x)), true);
});

test('cadastro de artesão guarda região e biografia; login e /auth/me devolvem o perfil', async () => {
  const dados = { nome: 'Artesão TC14', email: 'artesao.tc14@teste.com', senha: 'Teste@123', perfil: 'ARTESAO',
    regiaoProducao: 'Caruaru, PE', biografia: 'Conta criada no TC14.' };
  const sessao = (await request(app).post('/api/auth/register').send(dados).expect(201)).body;
  assert.equal(sessao.usuario.regiaoProducao, 'Caruaru, PE');
  const me = (await request(app).get('/api/auth/me').auth(sessao.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(me.biografia, 'Conta criada no TC14.');
  const publico = (await request(app).get(`/api/artesaos/${me.id}`).expect(200)).body;
  assert.deepEqual(publico, { id: me.id, nome: 'Artesão TC14', regiaoProducao: 'Caruaru, PE', biografia: 'Conta criada no TC14.', notaMedia: 0, totalAvaliacoes: 0 });
  await request(app).post('/api/auth/register').send({ ...dados, email: 'b@teste.com', biografia: 'x'.repeat(1001) }).expect(400);
});
