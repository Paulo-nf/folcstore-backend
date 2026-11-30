// Sobe a API com um banco temporário carregado com a massa do Plano de Testes
// (base-db.json do frontend). Equivale ao `npm run produzirDB` + API do json-server:
// cada execução começa do mesmo estado e o banco é apagado ao encerrar.
// Uso: node tests/iniciar-plano.mjs [caminho/base-db.json]   (PORT padrão 3003)
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(raiz);
const pasta = await mkdtemp(path.join(tmpdir(), 'folcstore-plano-'));
process.env.DATABASE_URL = `file:${path.join(pasta, 'plano.db').replaceAll('\\', '/')}`;
process.env.JWT_SECRET ||= randomBytes(32).toString('hex');
process.env.SEED_PASSWORD ||= 'senha123';
process.env.PORT ||= '3003';
// A suíte do plano faz dezenas de logins pelo mesmo IP (ver AUTH_RATE_LIMIT no README).
process.env.AUTH_RATE_LIMIT ||= '1000';
const tsx = ['node_modules/tsx/dist/cli.mjs'];
execFileSync(process.execPath, [...tsx, 'scripts/migrate.ts'], { env: process.env, stdio: 'inherit' });
execFileSync(process.execPath, [...tsx, 'prisma/importar-base-db.ts', ...process.argv.slice(2)], { env: process.env, stdio: 'inherit' });
const servidor = spawn(process.execPath, [...tsx, 'src/server.ts'], { env: process.env, stdio: 'inherit' });
let encerrando = false;
async function encerrar() {
  if (encerrando) return;
  encerrando = true;
  if (servidor.exitCode === null) {
    if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(servidor.pid), '/T', '/F']);
    else servidor.kill('SIGTERM');
  }
  await rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  process.exit(0);
}
process.once('SIGINT', encerrar);
process.once('SIGTERM', encerrar);
servidor.once('exit', () => { if (!encerrando) void encerrar(); });
