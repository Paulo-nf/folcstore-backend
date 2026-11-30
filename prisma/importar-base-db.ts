// Importa a massa do json-server do frontend (base-db.json) para o banco do Express.
// Mantém os e-mails do Plano de Testes (comprador@gmail.com, artesao1@folcstore.com.br, admin@gmail.com...).
// Uso: npm run db:importar-base -- [caminho/base-db.json] [--reset]
//   --reset apaga TODOS os dados do banco SQLite configurado antes de importar
//           (equivalente ao `npm run produzirDB` do json-server).
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient, Perfil, Prisma } from '@prisma/client';

interface EnderecoBase { id: string; cep: string; rua: string; numero?: string; bairro: string; complemento?: string; cidade: string; estado: string }
interface PessoaBase { id: string; nome: string; email: string; telefone?: string; cpf?: string; enderecos?: EnderecoBase[] }
interface ProdutoBase {
  id: string; sku?: string; titulo: string; descricao: string; materiaPrima?: string; tecnica?: string; regiaoProducao?: string;
  categoria: string; preco: number; tipo: string; quantidadeEstoque: number; prazoProducao?: number; idArtesao: string;
  linkImagens?: string[]; dimensoes?: object; guiaCuidados?: string; ativo?: boolean; dataCadastro?: string;
}
interface PedidoBase {
  id: string; idArtesao: string; idComprador: string; idProduto: string; tituloProduto: string; quantidade: number;
  precoUnitario: number; dataCompra: string; enderecoEntrega: EnderecoBase; pagamento: { metodo: string };
}
interface BaseDb { customers: PessoaBase[]; artesaos: PessoaBase[]; admins: PessoaBase[]; products: ProdutoBase[]; orders: PedidoBase[] }

/** UUID determinístico (formato v5) a partir do id legado, para que reimportações gerem os mesmos ids. */
export function uuidDe(legado: string): string {
  const h = createHash('sha1').update(`folcstore:${legado}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/** O json-server guarda "Rua das Flores, 10" em `rua`; o Express separa `numero`. */
export function separarNumero(endereco: EnderecoBase) {
  if (endereco.numero) return { rua: endereco.rua, numero: endereco.numero };
  const partes = /^(.*),\s*([^,]+)$/.exec(endereco.rua);
  return partes ? { rua: partes[1].trim(), numero: partes[2].trim() } : { rua: endereco.rua, numero: 's/n' };
}

function endereco(e: EnderecoBase) {
  return { cep: e.cep.replace(/\D/g, ''), ...separarNumero(e), bairro: e.bairro, complemento: e.complemento ?? '', cidade: e.cidade, estado: e.estado.toUpperCase() };
}

const centavos = (reais: number) => Math.round(reais * 100);

async function main() {
  const args = process.argv.slice(2);
  const reset = args.includes('--reset');
  const arquivo = path.resolve(args.find(a => !a.startsWith('--')) ?? process.env.BASE_DB_PATH ?? '../folcstore-frontend/base-db.json');
  const senha = process.env.SEED_PASSWORD;
  if (!senha || senha.length < 8 || Buffer.byteLength(senha) > 72) {
    throw new Error('Defina SEED_PASSWORD no .env (mínimo 8 caracteres, máximo 72 bytes)');
  }
  if (!process.env.DATABASE_URL?.startsWith('file:')) throw new Error('A importação só roda em bancos SQLite locais (DATABASE_URL=file:...)');
  const base = JSON.parse(readFileSync(arquivo, 'utf8')) as BaseDb;
  const prisma = new PrismaClient();
  try {
    if (reset) {
      await prisma.$transaction([
        prisma.itemPedido.deleteMany(), prisma.pedido.deleteMany(), prisma.itemCarrinho.deleteMany(),
        prisma.endereco.deleteMany(), prisma.produto.deleteMany(), prisma.categoria.deleteMany(), prisma.usuario.deleteMany(),
      ]);
    }
    const senhaHash = await bcrypt.hash(senha, 12);
    const ids = new Map<string, string>();
    const pessoas: [PessoaBase[], Perfil][] = [[base.customers, Perfil.COMPRADOR], [base.artesaos, Perfil.ARTESAO], [base.admins ?? [], Perfil.ADMIN]];
    for (const [lista, perfil] of pessoas) {
      for (const p of lista) {
        const email = p.email.trim().toLowerCase();
        const usuario = await prisma.usuario.upsert({
          where: { email }, update: {},
          create: { id: uuidDe(p.id), nome: p.nome, email, senhaHash, perfil, telefone: p.telefone ?? '' },
        });
        ids.set(p.id, usuario.id);
        for (const e of p.enderecos ?? []) {
          const id = uuidDe(`${p.id}/${e.id}`);
          await prisma.endereco.upsert({ where: { id }, update: {}, create: { id, usuarioId: usuario.id, ...endereco(e) } });
        }
      }
    }
    const categorias = new Map<string, string>();
    for (const nome of new Set(base.products.map(p => p.categoria))) {
      categorias.set(nome, (await prisma.categoria.upsert({ where: { nome }, update: {}, create: { nome } })).id);
    }
    for (const p of base.products) {
      const id = uuidDe(p.id);
      await prisma.produto.upsert({
        where: { id }, update: {},
        create: {
          id, sku: p.sku ?? '', titulo: p.titulo, descricao: p.descricao, materiaPrima: p.materiaPrima ?? '', tecnica: p.tecnica ?? '',
          regiaoProducao: p.regiaoProducao ?? '', categoriaId: categorias.get(p.categoria)!, precoCentavos: centavos(p.preco),
          tipo: p.tipo === 'lote' ? 'LOTE' : 'UNICO', quantidadeEstoque: p.quantidadeEstoque, prazoProducao: p.prazoProducao ?? 0,
          idArtesao: ids.get(p.idArtesao)!, galeriaImagens: p.linkImagens ?? [], dimensoes: (p.dimensoes ?? {}) as Prisma.InputJsonValue,
          guiaCuidados: p.guiaCuidados ?? '', ativo: p.ativo !== false, ...(p.dataCadastro && { criadoEm: new Date(p.dataCadastro) }),
        },
      });
    }
    // Cada pedido do json-server tem um único produto: vira um Pedido com um ItemPedido.
    for (const o of base.orders) {
      const id = uuidDe(o.id);
      const preco = centavos(o.precoUnitario);
      await prisma.pedido.upsert({
        where: { id }, update: {},
        create: {
          id, compradorId: ids.get(o.idComprador)!, totalCentavos: preco * o.quantidade, status: 'CONFIRMADO',
          metodoPagamento: o.pagamento.metodo === 'pix' ? 'PIX' : 'CARTAO', enderecoEntrega: endereco(o.enderecoEntrega),
          criadoEm: new Date(o.dataCompra),
          itens: { create: { id: uuidDe(`${o.id}/item`), produtoId: uuidDe(o.idProduto), quantidade: o.quantidade,
            precoUnitarioCentavos: preco, tituloProduto: o.tituloProduto, idArtesao: ids.get(o.idArtesao)! } },
        },
      });
    }
    await prisma.versaoCatalogo.update({ where: { id: 1 }, data: { versao: { increment: 1 } } });
    console.log(`Importado de ${arquivo}${reset ? ' (banco resetado)' : ''}: ${ids.size} contas, ${categorias.size} categorias, `
      + `${base.products.length} produtos e ${base.orders.length} pedidos. Senha de todas as contas: SEED_PASSWORD do .env.`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
