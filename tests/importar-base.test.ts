import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import request from 'supertest';
import type { Express } from 'express';
import type { PrismaClient } from '@prisma/client';
import { separarNumero, uuidDe } from '../prisma/importar-base-db';

let app: Express, prisma: PrismaClient, pasta: string, arquivo: string;
const tsx = 'node_modules/tsx/dist/cli.mjs';
const endereco = { id: 'end-1', cep: '50000-001', rua: 'Rua das Flores, 10', bairro: 'Centro', cidade: 'Olinda', estado: 'pe' };
const base = {
  customers: [{ id: 'cust-001', nome: 'Cliente 1 Folc', email: 'comprador@gmail.com', senha: 'senha', telefone: '(81) 9', enderecos: [endereco] }],
  artesaos: [{ id: 'art-001', nome: 'Mestre', email: 'artesao1@folcstore.com.br', senha: 'senha', regiaoProducao: 'Alto do Moura', biografia: 'Barro.' }],
  admins: [{ id: 'adm-001', nome: 'Gestor', email: 'admin@gmail.com', senha: 'senha' }],
  products: [{ id: 'prod-003', titulo: 'Trio Nordestino', descricao: 'Trio em barro com sanfona e zabumba.', categoria: 'Decoração',
    preco: 43.5, tipo: 'peca_unica', quantidadeEstoque: 1, idArtesao: 'art-001', linkImagens: ['https://exemplo/img.jpg'], ativo: true }],
  orders: [{ id: 'ord-0014', idArtesao: 'art-001', idComprador: 'cust-001', idProduto: 'prod-003', tituloProduto: 'Trio Nordestino',
    quantidade: 1, precoUnitario: 43.5, dataCompra: '2026-09-03T15:30:00.000Z', enderecoEntrega: endereco, pagamento: { metodo: 'pix' },
    situacaoEntrega: 'Entregue', codigoPostagem: 'BR200000014PE' }],
  avaliacoes: [{ id: 'aval-0001', idPedido: 'ord-0014', nota: 9, comentario: 'Linda.', data: '2026-09-10T10:00:00.000Z' }],
};

function importar(...args: string[]) {
  execFileSync(process.execPath, [tsx, 'prisma/importar-base-db.ts', arquivo, ...args], { env: process.env, stdio: 'pipe' });
}

before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), 'folcstore-importar-'));
  arquivo = path.join(pasta, 'base-db.json');
  await writeFile(arquivo, JSON.stringify(base));
  process.env.DATABASE_URL = `file:${path.join(pasta, 'test.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.SEED_PASSWORD = 'senha-de-teste';
  execFileSync(process.execPath, [tsx, 'scripts/migrate.ts'], { env: process.env, stdio: 'pipe' });
  ({ app } = await import('../src/app'));
  ({ prisma } = await import('../src/config/prisma'));
});
after(async () => {
  await prisma?.$disconnect();
  if (pasta) await rm(pasta, { recursive: true, force: true });
});

test('helpers: id determinístico e número separado da rua', () => {
  assert.equal(uuidDe('prod-003'), uuidDe('prod-003'));
  assert.match(uuidDe('prod-003'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(separarNumero(endereco), { rua: 'Rua das Flores', numero: '10' });
  assert.deepEqual(separarNumero({ ...endereco, rua: 'Sítio Alto' }), { rua: 'Sítio Alto', numero: 's/n' });
});

test('importa contas do plano de testes, catálogo, endereços e pedidos; reimportar não duplica', async () => {
  importar();
  importar();
  assert.equal(await prisma.usuario.count(), 3);
  assert.equal(await prisma.pedido.count(), 1);
  for (const email of ['comprador@gmail.com', 'artesao1@folcstore.com.br', 'admin@gmail.com']) {
    await request(app).post('/api/auth/login').send({ email, senha: 'senha-de-teste' }).expect(200);
  }
  const produto = (await request(app).get(`/api/produtos/${uuidDe('prod-003')}`).expect(200)).body;
  assert.equal(produto.precoCentavos, 4350);
  assert.equal(produto.tipo, 'UNICO');
  const login = await request(app).post('/api/auth/login').send({ email: 'comprador@gmail.com', senha: 'senha-de-teste' });
  const enderecos = (await request(app).get('/api/enderecos').auth(login.body.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(enderecos[0].numero, '10');
  assert.equal(enderecos[0].cep, '50000001');
  const pedidos = (await request(app).get('/api/pedidos').auth(login.body.token, { type: 'bearer' }).expect(200)).body;
  assert.equal(pedidos[0].itens[0].tituloProduto, 'Trio Nordestino');
  assert.equal(pedidos[0].itens[0].situacaoEntrega, 'ENTREGUE');
  assert.equal(pedidos[0].itens[0].codigoPostagem, 'BR200000014PE');
  assert.ok(pedidos[0].itens[0].avaliacao);
  const artesao = (await request(app).get(`/api/artesaos/${uuidDe('art-001')}`).expect(200)).body;
  assert.deepEqual(artesao, { id: uuidDe('art-001'), nome: 'Mestre', regiaoProducao: 'Alto do Moura', biografia: 'Barro.', notaMedia: 9, totalAvaliacoes: 1 });
  const categorias = (await request(app).get('/api/categorias').expect(200)).body.map((c: { nome: string }) => c.nome);
  assert.ok(categorias.includes('Cerâmica'));
});

test('--reset apaga dados criados fora da massa', async () => {
  await prisma.categoria.create({ data: { nome: 'Fora da massa' } });
  importar('--reset');
  assert.equal(await prisma.categoria.count({ where: { nome: 'Fora da massa' } }), 0);
  assert.equal(await prisma.produto.count(), 1);
});
