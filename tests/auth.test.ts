import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { registerSchema, loginSchema } from '../src/validators/auth.schema';
import { AppError } from '../src/errors/AppError';
import type { PrismaClient } from '@prisma/client';

let prisma: PrismaClient;
let authService: typeof import('../src/services/auth.service').authService;
let autenticar: typeof import('../src/middlewares/auth.middleware').autenticar;
let permitirPerfis: typeof import('../src/middlewares/auth.middleware').permitirPerfis;
let env: typeof import('../src/config/env').env;
let pastaTemporaria: string;
const senhaValida = 'SenhaForte123!';

before(async () => {
  pastaTemporaria = await mkdtemp(path.join(tmpdir(), 'folcstore-auth-test-'));
  process.env.DATABASE_URL = `file:${path.join(pastaTemporaria, 'test-auth.db').replaceAll('\\', '/')}`;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/migrate.ts'], { env: process.env, stdio: 'pipe' });
  // Importa só depois de configurar o ambiente, para o Prisma e o env usarem o banco temporário.
  ({ env } = await import('../src/config/env'));
  ({ prisma } = await import('../src/config/prisma'));
  ({ authService } = await import('../src/services/auth.service'));
  ({ autenticar, permitirPerfis } = await import('../src/middlewares/auth.middleware'));
});

after(async () => {
  await prisma?.$disconnect();
  if (pastaTemporaria) await rm(pastaTemporaria, { recursive: true, force: true });
});

// Cada teste cadastra o próprio usuário, então eles rodam isolados e em qualquer ordem.
async function cadastrar(perfil: 'COMPRADOR' | 'ARTESAO' = 'COMPRADOR', nome = 'Pessoa Teste') {
  const email = `${perfil.toLowerCase()}-${randomUUID()}@example.com`;
  return authService.registrar(registerSchema.parse({ nome, email, senha: senhaValida, perfil }));
}

const erroComStatus = (status: number, trecho = '') => (err: unknown) =>
  err instanceof AppError && err.status === status && err.message.includes(trecho);

test('Validação (auth.schema): rejeita senhas que não atendem aos critérios de senha forte', () => {
  const base = { nome: 'Teste', email: 't@ex.com' };
  for (const [senha, trecho] of [['123', '8 caracteres'], ['senhasimples123', 'maiúscula'], ['SENHASIMPLES123', 'minúscula'], ['SenhaSemNumero', 'número']]) {
    const resultado = registerSchema.safeParse({ ...base, senha });
    assert.equal(resultado.success, false, senha);
    assert.ok(resultado.error?.issues.some(i => i.message.includes(trecho)), senha);
  }
  assert.equal(registerSchema.safeParse({ ...base, senha: senhaValida }).success, true);
});

test('Validação (auth.schema): validação matemática de CPF e rejeição de ADMIN', () => {
  const base = { nome: 'Teste', email: 't@ex.com', senha: senhaValida };
  for (const cpf of ['111.111.111-11', '529.982.247-24', '123']) {
    const resultado = registerSchema.safeParse({ ...base, cpf });
    assert.equal(resultado.success, false, cpf);
    assert.ok(resultado.error?.issues.some(i => i.message.includes('CPF')), cpf);
  }
  const cpfValido = registerSchema.safeParse({ ...base, cpf: '529.982.247-25' });
  assert.equal(cpfValido.success && cpfValido.data.cpf, '52998224725');
  // Cadastro público nunca cria ADMIN.
  assert.equal(registerSchema.safeParse({ ...base, perfil: 'ADMIN' }).success, false);
});

test('Validação (auth.schema): login não aplica a regra de senha do cadastro', () => {
  assert.equal(loginSchema.safeParse({ email: 'a@ex.com', senha: 'x' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'a@ex.com', senha: '' }).success, false);
});

test('Serviço (auth.service): registro gera hash bcrypt, não expõe a senha e emite JWT só com o id', async () => {
  const dados = registerSchema.parse({ nome: 'Artesão Teste', email: `ARTESAO-${randomUUID()}@Example.com`, senha: senhaValida, perfil: 'ARTESAO' });
  const sessao = await authService.registrar(dados);

  assert.equal('senhaHash' in sessao.usuario, false);
  assert.equal(sessao.usuario.email, dados.email);
  assert.equal(sessao.usuario.email, sessao.usuario.email.toLowerCase());
  assert.equal(sessao.usuario.perfil, 'ARTESAO');

  const usuarioBanco = await prisma.usuario.findUniqueOrThrow({ where: { id: sessao.usuario.id } });
  assert.notEqual(usuarioBanco.senhaHash, senhaValida);
  assert.ok(usuarioBanco.senhaHash.startsWith('$2'));

  const decoded = jwt.verify(sessao.token, env.JWT_SECRET, { issuer: 'folcstore-backend', audience: 'folcstore' }) as jwt.JwtPayload;
  assert.equal(decoded.sub, sessao.usuario.id);
  // O token é legível por quem o tiver: dados pessoais não devem ir nele.
  for (const campo of ['email', 'nome', 'perfil', 'cpf']) assert.equal(campo in decoded, false, campo);
});

test('Serviço (auth.service): rejeita registro com e-mail duplicado (409 Conflict)', async () => {
  const { usuario } = await cadastrar('ARTESAO');
  const repetido = registerSchema.parse({ nome: 'Outro Usuário', email: ` ${usuario.email.toUpperCase()} `, senha: senhaValida });
  await assert.rejects(authService.registrar(repetido), erroComStatus(409));
});

test('Serviço (auth.service): login com credenciais válidas e rejeição de senha incorreta', async () => {
  const { usuario } = await cadastrar('ARTESAO');
  const sessao = await authService.entrar(loginSchema.parse({ email: usuario.email, senha: senhaValida }));
  assert.ok(sessao.token);
  assert.equal(sessao.usuario.id, usuario.id);

  await assert.rejects(authService.entrar(loginSchema.parse({ email: usuario.email, senha: 'SenhaErrada123!' })), erroComStatus(401));
  await assert.rejects(authService.entrar(loginSchema.parse({ email: 'inexistente@example.com', senha: senhaValida })), erroComStatus(401));
});

test('Middleware (auth.middleware): validação de token Bearer e controle de acesso por perfil', async () => {
  const comprador = await cadastrar('COMPRADOR');
  const requisicao = (authorization?: string) => ({ headers: authorization ? { authorization } : {} }) as Parameters<typeof autenticar>[0];
  const resposta = {} as Parameters<typeof autenticar>[1];

  await assert.rejects(async () => autenticar(requisicao(), resposta, () => {}), erroComStatus(401, 'Bearer'));

  const tokenExpirado = jwt.sign({}, env.JWT_SECRET, { subject: comprador.usuario.id, expiresIn: -1, issuer: 'folcstore-backend', audience: 'folcstore' });
  await assert.rejects(async () => autenticar(requisicao(`Bearer ${tokenExpirado}`), resposta, () => {}), erroComStatus(401, 'expirado'));

  let nextChamado = false;
  const reqValida = requisicao(`Bearer ${comprador.token}`);
  await autenticar(reqValida, resposta, () => { nextChamado = true; });
  assert.equal(nextChamado, true);
  assert.equal(reqValida.usuario?.id, comprador.usuario.id);
  assert.equal(reqValida.usuario?.perfil, 'COMPRADOR');

  assert.throws(() => permitirPerfis('ARTESAO')(reqValida, resposta, () => {}), erroComStatus(403));
  let nextComprador = false;
  permitirPerfis('COMPRADOR')(reqValida, resposta, () => { nextComprador = true; });
  assert.equal(nextComprador, true);
});
