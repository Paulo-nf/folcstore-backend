import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import request from 'supertest';
import type { Express } from 'express';

let app: Express, pasta: string;
before(async () => {
  pasta = await mkdtemp(path.join(tmpdir(), 'folcstore-limite-'));
  process.env.DATABASE_URL = `file:${path.join(pasta, 'test.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.AUTH_RATE_LIMIT = '2';
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env: process.env, stdio: 'pipe' });
  ({ app } = await import('../src/app'));
});
after(async () => {
  const { prisma } = await import('../src/config/prisma');
  await prisma.$disconnect();
  if (pasta) await rm(pasta, { recursive: true, force: true });
});

test('AUTH_RATE_LIMIT define quantas tentativas de login/cadastro cada IP tem', async () => {
  const tentativa = () => request(app).post('/api/auth/login').send({ email: 'ninguem@example.com', senha: 'qualquer-senha' });
  await tentativa().expect(401);
  await tentativa().expect(401);
  const bloqueada = await tentativa().expect(429);
  assert.match(bloqueada.body.erro, /Muitas tentativas/);
});
