import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import type { Express } from 'express';
import type { PrismaClient } from '@prisma/client';

let app: Express;
let prisma: PrismaClient;
let pastaTemporaria: string;
let ceramica: string;
let textil: string;

before(async () => {
  pastaTemporaria = await mkdtemp(path.join(tmpdir(), 'folcstore-filtros-'));
  process.env.DATABASE_URL = `file:${path.join(pastaTemporaria, 'filtros.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env: process.env, stdio: 'pipe' });
  ({ app } = await import('../src/app'));
  ({ prisma } = await import('../src/config/prisma'));
  // upsert: as migrations do PostgreSQL já criam algumas categorias.
  const categoria = (nome: string) => prisma.categoria.upsert({ where: { nome }, update: {}, create: { nome } });
  ceramica = (await categoria('Cerâmica')).id;
  textil = (await categoria('Têxtil')).id;
  const artesao = await prisma.usuario.create({ data: { nome: 'Artesã', email: 'artesa@example.com', senhaHash: 'x', perfil: 'ARTESAO' } });
  const base = { descricao: 'Peça artesanal feita à mão', idArtesao: artesao.id, quantidadeEstoque: 3 };
  const produtos = [
    { titulo: 'Vaso de Barro', tecnica: 'Modelagem', regiaoProducao: 'Caruaru, PE', materiaPrima: 'Argila', precoCentavos: 5000, categoriaId: ceramica, tipo: 'LOTE' as const },
    { titulo: 'Prato Pintado', tecnica: 'Pintura', regiaoProducao: 'Tracunhaém, PE', materiaPrima: 'Argila', precoCentavos: 12000, categoriaId: ceramica, tipo: 'UNICO' as const, quantidadeEstoque: 1 },
    { titulo: 'Toalha de Renda', tecnica: 'Renda renascença', regiaoProducao: 'Poção, PE', materiaPrima: 'Algodão', precoCentavos: 30000, categoriaId: textil, tipo: 'LOTE' as const },
    { titulo: 'Bolsa de Palha', tecnica: 'Trançado', regiaoProducao: 'Caruaru, PE', materiaPrima: 'Palha', precoCentavos: 8000, categoriaId: textil, tipo: 'LOTE' as const, quantidadeEstoque: 0 },
    { titulo: 'Inativo', tecnica: 'Modelagem', regiaoProducao: 'Caruaru, PE', materiaPrima: 'Argila', precoCentavos: 1000, categoriaId: ceramica, tipo: 'LOTE' as const, ativo: false },
  ];
  // Datas distintas para a ordenação por "recentes" ser determinística.
  for (const [i, p] of produtos.entries()) {
    await prisma.produto.create({ data: { ...base, ...p, criadoEm: new Date(Date.UTC(2026, 0, i + 1)) } });
  }
});

after(async () => {
  await prisma?.$disconnect();
  if (pastaTemporaria) await rm(pastaTemporaria, { recursive: true, force: true });
});

async function titulos(query: string) {
  const res = await request(app).get(`/api/produtos?${query}`).expect(200);
  return (res.body.dados as { titulo: string }[]).map(p => p.titulo);
}

test('Filtros: sem filtro lista só ativos, do mais recente para o mais antigo', async () => {
  assert.deepEqual(await titulos(''), ['Bolsa de Palha', 'Toalha de Renda', 'Prato Pintado', 'Vaso de Barro']);
});

test('Filtros: busca ignora maiúsculas e procura em título e descrição', async () => {
  assert.deepEqual(await titulos('busca=barro'), ['Vaso de Barro']);
  assert.equal((await titulos('busca=ARTESANAL')).length, 4);
  assert.deepEqual(await titulos('busca=inexistente'), []);
});

test('Filtros: categoria, técnica, região, matéria-prima e tipo', async () => {
  assert.deepEqual(await titulos(`categoriaId=${textil}`), ['Bolsa de Palha', 'Toalha de Renda']);
  assert.deepEqual(await titulos('tecnica=renda'), ['Toalha de Renda']);
  assert.deepEqual(await titulos('regiao=caruaru'), ['Bolsa de Palha', 'Vaso de Barro']);
  assert.deepEqual(await titulos('materiaPrima=argila'), ['Prato Pintado', 'Vaso de Barro']);
  assert.deepEqual(await titulos('tipo=UNICO'), ['Prato Pintado']);
});

test('Filtros: faixa de preço em centavos, inclusive nos limites', async () => {
  assert.deepEqual(await titulos('precoMinCentavos=8000&precoMaxCentavos=12000'), ['Bolsa de Palha', 'Prato Pintado']);
  assert.deepEqual(await titulos('precoMinCentavos=12001'), ['Toalha de Renda']);
  assert.deepEqual(await titulos('precoMaxCentavos=5000'), ['Vaso de Barro']);
});

test('Filtros: disponivel=true esconde produtos sem estoque', async () => {
  assert.deepEqual(await titulos('disponivel=true'), ['Toalha de Renda', 'Prato Pintado', 'Vaso de Barro']);
  assert.equal((await titulos('disponivel=false')).length, 4);
});

test('Filtros: ordenação por preço e por título', async () => {
  assert.deepEqual(await titulos('ordenar=preco_asc'), ['Vaso de Barro', 'Bolsa de Palha', 'Prato Pintado', 'Toalha de Renda']);
  assert.deepEqual(await titulos('ordenar=preco_desc'), ['Toalha de Renda', 'Prato Pintado', 'Bolsa de Palha', 'Vaso de Barro']);
  assert.deepEqual(await titulos('ordenar=titulo'), ['Bolsa de Palha', 'Prato Pintado', 'Toalha de Renda', 'Vaso de Barro']);
});

test('Filtros: se combinam e a paginação conta só os resultados filtrados', async () => {
  assert.deepEqual(await titulos(`categoriaId=${ceramica}&materiaPrima=argila&precoMaxCentavos=6000`), ['Vaso de Barro']);
  const res = await request(app).get('/api/produtos?regiao=PE&ordenar=preco_asc&limite=2&pagina=2').expect(200);
  assert.deepEqual(res.body.dados.map((p: { titulo: string }) => p.titulo), ['Prato Pintado', 'Toalha de Renda']);
  assert.equal(res.body.total, 4);
  assert.equal(res.body.totalPaginas, 2);
});

test('Filtros: valores inválidos dão 400', async () => {
  for (const query of ['precoMinCentavos=5000&precoMaxCentavos=1000', 'precoMinCentavos=-1', 'tipo=OUTRO',
    'ordenar=aleatorio', 'disponivel=sim', 'categoriaId=nao-e-uuid', 'campoDesconhecido=1']) {
    await request(app).get(`/api/produtos?${query}`).expect(400);
  }
});
