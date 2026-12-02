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
  pasta = await mkdtemp(path.join(tmpdir(), 'folcstore-entrega-'));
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
async function usuario(perfil: 'COMPRADOR' | 'ARTESAO' | 'ADMIN') {
  const u = await prisma.usuario.create({ data: { nome: perfil, email: `${randomUUID()}@example.com`, senhaHash: 'x', perfil } });
  return { id: u.id, token: token(u.id) };
}
/** Cria uma venda (pedido com um item) do artesão para o comprador. */
async function venda() {
  const artesao = await usuario('ARTESAO'), comprador = await usuario('COMPRADOR');
  const produto = await prisma.produto.create({ data: { titulo: 'Vaso', descricao: 'Vaso artesanal de teste', tecnica: 'Barro',
    regiaoProducao: 'Olinda', precoCentavos: 1000, quantidadeEstoque: 1, idArtesao: artesao.id, categoriaId } });
  const pedido = await prisma.pedido.create({ data: { compradorId: comprador.id, totalCentavos: 1000, status: 'CONFIRMADO',
    itens: { create: { produtoId: produto.id, quantidade: 1, precoUnitarioCentavos: 1000, tituloProduto: 'Vaso', idArtesao: artesao.id } } },
  include: { itens: true } });
  return { artesao, comprador, itemId: pedido.itens[0].id };
}
const postar = (t: string, id: string, codigoPostagem: unknown) =>
  request(app).patch(`/api/artesao/pedidos/itens/${id}/postagem`).auth(t, { type: 'bearer' }).send({ codigoPostagem });
const receber = (t: string, id: string) =>
  request(app).patch(`/api/pedidos/itens/${id}/recebimento`).auth(t, { type: 'bearer' });

test('fluxo completo: aguardando envio -> enviado -> entregue, visível para comprador e artesão', async () => {
  const { artesao, comprador, itemId } = await venda();
  const inicial = (await request(app).get('/api/pedidos').auth(comprador.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(inicial[0].itens[0].situacaoEntrega, 'AGUARDANDO_ENVIO');
  const enviado = (await postar(artesao.token, itemId, ' ab123456789br ').expect(200)).body;
  assert.equal(enviado.situacaoEntrega, 'ENVIADO');
  assert.equal(enviado.codigoPostagem, 'AB123456789BR');
  assert.ok(enviado.enviadoEm);
  const vendas = (await request(app).get('/api/artesao/pedidos').auth(artesao.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(vendas[0].itens[0].codigoPostagem, 'AB123456789BR');
  const entregue = (await receber(comprador.token, itemId).expect(200)).body;
  assert.equal(entregue.situacaoEntrega, 'ENTREGUE');
  assert.ok(entregue.entregueEm);
});

test('TC07/TC08: códigos fora do padrão são rejeitados sem gravar nada', async () => {
  const { artesao, itemId } = await venda();
  for (const codigo of ['123ABC', 'AB12345678BR', 'AB1234567890BR', '', 'AB123456789', 42]) {
    const r = await postar(artesao.token, itemId, codigo).expect(400);
    assert.match(r.body.campos[0].mensagem, /Código de postagem inválido/);
  }
  const item = await prisma.itemPedido.findUniqueOrThrow({ where: { id: itemId } });
  assert.equal(item.situacaoEntrega, 'AGUARDANDO_ENVIO');
  assert.equal(item.codigoPostagem, null);
  await postar(artesao.token, itemId, 'BR200000159PE').expect(200);
});

test('TC05: segunda postagem é recusada, inclusive em requisições simultâneas', async () => {
  const { artesao, itemId } = await venda();
  const respostas = await Promise.all([postar(artesao.token, itemId, 'AB123456789BR'), postar(artesao.token, itemId, 'CD987654321BR')]);
  assert.deepEqual(respostas.map(r => r.status).sort(), [200, 409]);
  await postar(artesao.token, itemId, 'EF111111111BR').expect(409);
});

test('TC04: comprador não confirma recebimento antes do envio nem duas vezes', async () => {
  const { artesao, comprador, itemId } = await venda();
  assert.match((await receber(comprador.token, itemId).expect(409)).body.erro, /ainda não foi enviado/);
  await postar(artesao.token, itemId, 'AB123456789BR').expect(200);
  await receber(comprador.token, itemId).expect(200);
  assert.match((await receber(comprador.token, itemId).expect(409)).body.erro, /já foi confirmado/);
});

test('cada perfil só altera os próprios itens', async () => {
  const { artesao, comprador, itemId } = await venda();
  const outroArtesao = await usuario('ARTESAO'), outroComprador = await usuario('COMPRADOR');
  await postar(outroArtesao.token, itemId, 'AB123456789BR').expect(404);
  await postar(comprador.token, itemId, 'AB123456789BR').expect(403);
  await request(app).patch(`/api/artesao/pedidos/itens/${itemId}/postagem`).send({ codigoPostagem: 'AB123456789BR' }).expect(401);
  await postar(artesao.token, 'nao-e-uuid', 'AB123456789BR').expect(400);
  await postar(artesao.token, itemId, 'AB123456789BR').expect(200);
  await receber(outroComprador.token, itemId).expect(404);
  await receber(artesao.token, itemId).expect(403);
});

test('listas de pedidos: artesão vê só os próprios itens e só o admin vê todos', async () => {
  const a = await venda(), b = await venda();
  const admin = await usuario('ADMIN');
  const vendasA = (await request(app).get('/api/artesao/pedidos').auth(a.artesao.token, { type: 'bearer' }).expect(200)).body;
  assert.deepEqual(vendasA.flatMap((p: { itens: { id: string }[] }) => p.itens.map(i => i.id)), [a.itemId]);
  assert.equal(vendasA[0].comprador.nome, 'COMPRADOR');
  const todos = (await request(app).get('/api/admin/pedidos').auth(admin.token, { type: 'bearer' }).expect(200)).body;
  const ids = todos.flatMap((p: { itens: { id: string }[] }) => p.itens.map(i => i.id));
  assert.ok(ids.includes(a.itemId) && ids.includes(b.itemId));
  for (const t of [a.artesao.token, a.comprador.token]) {
    await request(app).get('/api/admin/pedidos').auth(t, { type: 'bearer' }).expect(403);
  }
  await request(app).get('/api/artesao/pedidos').auth(a.comprador.token, { type: 'bearer' }).expect(403);
});
