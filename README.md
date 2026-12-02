# FolcStore Backend

API do FolcStore, marketplace de artesanato regional. Usa **Node.js + TypeScript +
Express 5 + Prisma + JWT**, com **SQLite** no desenvolvimento local e **PostgreSQL**
no deploy. Um serviço Python separado (porta 3004) calcula as recomendações.

O frontend Next.js fica no repositório `folcstore-frontend` e consome esta API.

## Situação das histórias

| História | Situação |
| --- | --- |
| US01 — estrutura, banco e seed | Implementada: usuários, categorias, produtos, pedidos, itens, avaliações e endereços |
| US02 — cadastro, login e perfis | Implementada: JWT de 1 hora, hash bcrypt, senha forte e CPF validados no cadastro, proteção por perfil |
| US03 — catálogo e gestão | Implementada: busca, filtros, ordenação, paginação, detalhe, criação, atualização e exclusão lógica |
| US03 — pedidos recebidos pelo artesão | Implementada: consulta, declaração de postagem com código de rastreio e confirmação de recebimento |
| US04 — carrinho e pedidos | Implementada: carrinho persistido, checkout transacional e idempotente, histórico |
| US05 — recomendações | Serviço Python HTTP implementado (U2); adaptador para o BentoML original pendente |
| US06 — Redis e filas | Cache Redis do catálogo implementado; **filas e processamento assíncrono pendentes** |
| US07 — cache, Swagger e indicadores | Cache e Swagger (`/api-docs`) implementados; o admin lista os últimos 100 pedidos, sem endpoint de indicadores |

Avaliações e perfil público do artesão (região, biografia e nota média) também estão
implementados e substituem as rotas que o frontend usava no json-server.

## Como executar

Pré-requisitos: Node.js 22.12 ou superior e, para as recomendações, Python 3.

```bash
npm ci
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

Abra o `.env` e preencha:

- `JWT_SECRET` com uma chave gerada por
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`;
- `SEED_PASSWORD` com uma senha de teste de pelo menos 8 caracteres.

Não publique esse arquivo. Depois:

```bash
npm run db:generate   # gera o cliente Prisma
npm run db:migrate    # cria prisma/dev.db e aplica as migrations
npm run db:seed       # contas e produtos de demonstração (pode repetir)
npm run dev           # API em http://localhost:3003
```

Confira em http://localhost:3003/api/health: a resposta deve ser
`{"status":"ok","banco":"conectado"}`. Para as recomendações, rode
`npm run recommender` em outro terminal (porta 3004). Sem ele, a API continua
funcionando e o frontend usa sugestões locais.

Nas próximas vezes basta `npm run dev`. Depois de trocar de branch, rode
`npm run db:generate` e `npm run db:migrate`: um cliente Prisma desatualizado faz
quase todos os testes falharem. O seed não duplica registros nem apaga alterações,
e mudar `SEED_PASSWORD` não troca a senha de contas já criadas.

Contas do seed, todas com a senha `SEED_PASSWORD`:

| E-mail | Perfil |
| --- | --- |
| artesao@example.com | ARTESAO |
| comprador@example.com | COMPRADOR |
| admin@example.com | ADMIN |

O cadastro público só cria COMPRADOR e ARTESAO. Para ver os registros: `npm run db:studio`.

### Massa do Plano de Testes (base-db.json do frontend)

Para usar as mesmas contas e produtos do json-server (`comprador@gmail.com`,
`artesao1@folcstore.com.br`, `admin@gmail.com`...), importe o `base-db.json` do
frontend (pasta irmã por padrão):

```bash
npm run db:importar-base             # adiciona sem apagar nada; pode repetir
npm run db:importar-base -- --reset  # apaga o banco local antes (só SQLite)
npm run db:importar-base -- caminho/para/base-db.json
```

As contas importadas usam a senha `SEED_PASSWORD`, não a senha `senha` do
json-server, porque o backend exige no mínimo 8 caracteres. Os ids legados
(`prod-003`, `ord-0014`...) viram UUIDs determinísticos, iguais a cada importação.

## Variáveis de ambiente

Ficam no `.env`, criado a partir do `.env.example`. O `.env` não vai para o Git.

| Variável | Para que serve | Obrigatória | Padrão / exemplo |
| --- | --- | --- | --- |
| `DATABASE_URL` | Banco: arquivo SQLite local ou URL PostgreSQL no deploy | Sim | `"file:./dev.db"` |
| `DATABASE_URL_UNPOOLED` | Conexão direta do PostgreSQL usada pelas migrations | Só no deploy | URL direta do Neon |
| `JWT_SECRET` | Chave que assina os tokens (mínimo 32 caracteres) | Sim | gerada como acima |
| `PORT` / `HOST` | Porta e endereço da API | Não | `3003` / `127.0.0.1` |
| `FRONTEND_URL` | Origem liberada no CORS | Não | `http://localhost:3000` |
| `RECOMMENDER_URL` | Serviço Python de recomendações | Não | `http://127.0.0.1:3004` |
| `RECOMMENDER_TIMEOUT_MS` | Espera máxima pelo recomendador (100 a 120000 ms) | Não | `15000` |
| `REDIS_URL` | Redis do cache do catálogo; sem ele, a API consulta o banco | Não | `redis://127.0.0.1:6379` |
| `CACHE_CATALOGO_TTL_SEGUNDOS` | Validade do cache do catálogo (1 a 300) | Não | `60` |
| `AUTH_RATE_LIMIT` | Tentativas de cadastro + login por IP a cada 15 minutos | Não | `30` |
| `SEED_PASSWORD` | Senha das contas do seed e da importação (mínimo 8 caracteres) | Só para seed/importação | uma senha de teste |

## Arquitetura

Cada requisição atravessa as camadas sempre na mesma ordem, e cada camada só chama a seguinte:

```text
Requisição HTTP
  -> routes        liga URL a middlewares (autenticação, perfil, limite) e ao controller
  -> controllers   valida a entrada com os schemas de validators/ e monta a resposta HTTP
  -> services      regras de negócio; erros como AppError(status, mensagem)
  -> repositories  únicas que usam o Prisma
  -> banco (SQLite local / PostgreSQL no deploy)
```

Regras para manter o padrão:

- Rota não tem lógica: só `routes.get('/caminho', middlewares..., controller.funcao)`.
- Controller não importa Prisma nem repository; schemas Zod ficam em `src/validators/`.
- Service não importa `config/prisma`. Operações que precisam de transação (carrinho
  e checkout) recebem o cliente da transação de `transacaoCompra` e o repassam às
  funções de `compra.repository`.
- `src/integrations/` guarda o que fala com serviços externos (Redis e recomendador).

```text
prisma/
  schema.prisma            modelo usado localmente (SQLite)
  postgresql/              schema e migrations do PostgreSQL (deploy)
  migrations/              migrations do SQLite
  seed.ts                  dados de demonstração
  importar-base-db.ts      importa o base-db.json do frontend
src/
  routes/index.ts          todas as rotas
  controllers/             entrada e saída HTTP
  services/                regras de negócio
  repositories/            consultas Prisma
  validators/              schemas Zod
  integrations/            cache Redis e cliente do recomendador
  middlewares/             autenticação, perfis e tratamento de erros
  config/                  variáveis de ambiente e cliente Prisma
  errors/AppError.ts       erro com status HTTP
services/recomendador/     serviço Python de recomendações
tests/                     testes com banco temporário (node:test + supertest)
docs/                      OpenAPI, deploy, cache, compra local, U2 e uso de IA
```

## Regras de negócio

- Preços são inteiros em centavos (`8990` = R$ 89,90), evitando erros de arredondamento.
- Peças `UNICO` aceitam estoque 0 ou 1; `LOTE` aceita estoque não negativo.
- `DELETE /api/produtos/:id` só desativa o produto, que some do catálogo e continua nos pedidos.
- O checkout é transacional e idempotente (`Idempotency-Key`): confere a versão do
  carrinho e o total esperado, baixa o estoque e cria um pedido com o preço do momento.
- Cada item de pedido tem seu ciclo de entrega: `AGUARDANDO_ENVIO` → `ENVIADO` (o artesão
  informa o código de rastreio, como `AB123456789BR`) → `ENTREGUE` (o comprador confirma).
  Não é possível pular etapas nem declarar a postagem duas vezes.
- Só o comprador avalia, depois da entrega, uma vez por item (nota de 0 a 10). A nota
  média do artesão é calculada no banco.

## Endpoints

A documentação completa, com corpos e respostas, está no Swagger (`/api-docs`).

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | /api/health | Público; verifica a conexão com o banco |
| POST | /api/auth/register | Público; COMPRADOR ou ARTESAO |
| POST | /api/auth/login | Público |
| GET | /api/auth/me | Qualquer usuário logado |
| GET | /api/categorias | Público |
| GET | /api/produtos | Público; filtros e paginação (veja abaixo) |
| GET | /api/produtos/:id | Público; só produto ativo |
| POST | /api/produtos | ARTESAO |
| PUT / DELETE | /api/produtos/:id | ARTESAO dono do produto |
| GET | /api/artesaos, /api/artesaos/:id | Público; perfil com nota média |
| GET | /api/avaliacoes?idArtesao= ou ?idProduto= | Público |
| POST | /api/avaliacoes | COMPRADOR, item entregue |
| GET / DELETE | /api/carrinho | COMPRADOR |
| PUT / DELETE | /api/carrinho/itens/:produtoId | COMPRADOR |
| GET / POST | /api/enderecos | COMPRADOR (até 20) |
| DELETE | /api/enderecos/:id | COMPRADOR dono do endereço |
| POST | /api/pedidos | COMPRADOR; exige `Idempotency-Key` |
| GET | /api/pedidos | COMPRADOR; os próprios pedidos |
| PATCH | /api/pedidos/itens/:id/recebimento | COMPRADOR do pedido |
| GET | /api/artesao/pedidos | ARTESAO; pedidos com itens dele |
| PATCH | /api/artesao/pedidos/itens/:id/postagem | ARTESAO dono do item |
| GET | /api/admin/pedidos | ADMIN; últimos 100 pedidos |
| GET | /api/recomendacoes?produtoId= | Público; até 60 por minuto |
| POST | /api/recomendacoes/lote | ARTESAO; até 6 por minuto |

### Filtros do catálogo

Parâmetros de `GET /api/produtos`, todos opcionais e combináveis:

| Parâmetro | Efeito |
| --- | --- |
| `busca` | Texto no título ou na descrição |
| `categoriaId` | Categoria exata (UUID de `/api/categorias`) |
| `tecnica`, `regiao`, `materiaPrima` | Parte do texto do campo |
| `tipo` | `UNICO` ou `LOTE` |
| `precoMinCentavos`, `precoMaxCentavos` | Faixa de preço em centavos, limites inclusos |
| `disponivel=true` | Só produtos com estoque |
| `ordenar` | `recentes` (padrão), `preco_asc`, `preco_desc` ou `titulo` |
| `idArtesao` | Produtos de um artesão |
| `pagina`, `limite` | Paginação: padrão 1 e 12, máximo 50 por página |

Resposta: `{ dados: [...], pagina, limite, total, totalPaginas }`. Os filtros de texto
não diferenciam maiúsculas, no SQLite e no PostgreSQL, mas diferenciam acentos
("ceramica" não encontra "Cerâmica"). Parâmetro desconhecido ou preço mínimo maior
que o máximo dá 400. Com `REDIS_URL`, cada combinação de filtros fica em cache e é
invalidada quando um produto ou estoque muda (veja `docs/cache-catalogo.md`).

### Erros

Respostas de erro usam `{ erro: "mensagem" }`, com `campos: [{ campo, mensagem }]`
quando a validação falha. Status: 400 entrada inválida; 401 token ou login inválido;
403 perfil ou dono incorreto; 404 recurso ausente; 409 conflito (duplicidade, estoque,
estado de entrega); 422 limite de negócio; 429 muitas tentativas de autenticação.

## Swagger

Com a API rodando, abra http://localhost:3003/api-docs. Para as rotas com cadeado,
faça login em `POST /api/auth/login`, copie o `token`, clique em **Authorize** e cole.
O token vale 1 hora. O Swagger lê `docs/openapi.yaml` quando o servidor inicia:
ao criar ou mudar uma rota, atualize esse arquivo e reinicie o servidor.

## Testes

```bash
npm run build    # checagem de tipos e compilação
npm test         # todos os testes, cada arquivo com um banco SQLite temporário
```

Os testes cobrem autenticação, perfis, catálogo e filtros, carrinho e checkout
concorrentes, envio e recebimento, avaliações, importação da massa de testes,
limite de tentativas e recomendações (inicia o serviço Python).

O teste do cache precisa de um Redis de teste:

```bash
docker run -d --rm --name redis-teste -p 6379:6379 redis:7-alpine
TEST_REDIS_URL=redis://127.0.0.1:6379/15 npm run test:cache
```

## Integração com o frontend

| Serviço | Porta local |
| --- | --- |
| Frontend Next.js | 3000 |
| Esta API Express | 3003 |
| Recomendador Python | 3004 |
| json-server (legado, só para a massa do Plano de Testes) | 3001 |

O frontend chama esta API pela variável `NEXT_PUBLIC_BACKEND_URL`
(padrão `http://localhost:3003/api`) e guarda o JWT da sessão. O contrato difere do
json-server antigo: rotas em português (`/produtos`), preços em centavos e listas
paginadas. Contas que só existem no json-server precisam ser importadas (veja a massa
do Plano de Testes acima).

## Deploy

O deploy usa PostgreSQL (Neon) e Render, com o schema e as migrations de
`prisma/postgresql/`. Os scripts `build:render` e `start:render` geram o cliente
PostgreSQL e aplicam as migrations. O passo a passo está em `docs/deploy-pi4-205.md`.

Ao mudar o modelo, atualize os dois schemas (`prisma/schema.prisma` e
`prisma/postgresql/schema.prisma`) e crie uma migration para cada banco.

## Pendências conhecidas

- Filas e processamento assíncrono (US06).
- Endpoint de indicadores para o admin; hoje `/api/admin/pedidos` traz só os últimos 100 pedidos.
- Adaptador para o recomendador BentoML original (US05).
- Busca sem diferenciar acentos.
- Recuperação de senha, renovação/revogação de tokens e limite de tentativas
  compartilhado entre instâncias (hoje fica em memória).

## Outros documentos

- [Compra local: contrato e evidências](docs/compra-local.md)
- [Cache do catálogo](docs/cache-catalogo.md)
- [Unidade 2: execução](docs/execucao-u2.md), [arquitetura](docs/arquitetura-u2.md) e [desempenho](docs/desempenho-u2.md)
- [Deploy do recomendador](docs/deploy-recomendador.md)
- [Revisão de código](docs/code-review.md)
- [Declaração de uso de IA](docs/uso-de-ia.md)
