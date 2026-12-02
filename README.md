# FolcStore Backend

## Cache do catálogo

A listagem de produtos tem cache Redis opcional, com invalidação após alterações
de produtos e estoque. Veja a [configuração e os testes do PI4-198](docs/cache-catalogo.md).

## Compra local integrada

Carrinho persistido, endereços, checkout transacional, idempotência e histórico
estão implementados e integrados ao frontend. Veja [execução e evidências](docs/compra-local.md).
Cadastros do frontend agora usam JWT do Express; contas antigas do json-server
precisam ser cadastradas ou migradas para este banco.

## Entrega da Unidade 2

Arquitetura distribuída, processamento paralelo e benchmark implementados.
Leia [como executar](docs/execucao-u2.md), o [diagrama e justificativas](docs/arquitetura-u2.md)
e o [relatório de desempenho](docs/desempenho-u2.md). As amostras brutas ficam em
`benchmarks/resultados/`. O restante deste README descreve a base inicial.

Primeira entrega do backend, pensada para estudar e evoluir em pequenas etapas.
Usa **Node.js + TypeScript + Express 5 + Prisma + SQLite + JWT**.
SQLite é um banco relacional em arquivo: você não precisa instalar PostgreSQL para começar.
O Prisma está na versão 6.19.3; o lockfile fixa as versões usadas nesta entrega.
Os overrides de `deepmerge-ts` e `effect` atualizam dependências transitivas do
Prisma para versões corrigidas. Geração do cliente, migrations e testes foram
validados com essas versões.

## Histórias desta entrega

| História | Situação |
| --- | --- |
| US01 — estrutura, banco e seed | Implementada; usuários, categorias, produtos, pedidos e itens modelados |
| US02 — cadastro, login e perfis | Implementada; JWT de 1 hora, hash bcrypt e proteção por perfil |
| US03 — catálogo e gestão | Núcleo implementado: filtros, paginação, detalhe, criação, atualização e exclusão lógica |
| US03 — complemento: pedidos recebidos pelo artesão | Implementado: consulta, declaração de postagem com código de rastreio e confirmação de recebimento |
| US04 — carrinho e pedidos | Implementada na etapa local: persistência, checkout transacional e histórico |
| US05 — recomendações | Serviço Python HTTP implementado na U2; adaptador para BentoML original pendente |
| US06 — Redis e filas | Pendente |
| US07 — cache, Swagger e indicadores administrativos | Swagger implementado (`/api-docs`); cache e indicadores pendentes |

O cadastro público permite COMPRADOR e ARTESAO. ADMIN é criado pelo seed local;
não há ainda painel nem endpoints de indicadores. O middleware permite restringir novas rotas por qualquer um dos três perfis.

## Como executar no PowerShell

Pré-requisito: Node.js 22.12 ou superior (preferencialmente uma versão LTS).

```powershell
cd "C:\Users\Pedro Falcão\Desktop\Projeto 4\folcstore-backend"
npm ci
Copy-Item .env.example .env
```

Gere a chave do JWT:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Abra `.env` e preencha `JWT_SECRET` com a chave gerada e `SEED_PASSWORD` com uma
senha de teste de pelo menos 8 caracteres. Não publique esse arquivo.
Depois execute:

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Acesse http://localhost:3003/api/health. O resultado deve ser
`{"status":"ok","banco":"conectado"}`.
O servidor local escuta apenas em `127.0.0.1`. Pare com Ctrl+C.

Nas próximas vezes basta `npm run dev`. O banco fica em `prisma/dev.db` e persiste
entre execuções. Não copie `.env.example` sobre um `.env` já configurado.
O seed pode ser repetido: não duplica registros nem apaga alterações existentes.
Mudar `SEED_PASSWORD` não troca a senha de contas já criadas.

Contas fictícias do seed, todas com a senha definida no seu `.env`:

| E-mail | Perfil |
| --- | --- |
| artesao@example.com | ARTESAO |
| comprador@example.com | COMPRADOR |
| admin@example.com | ADMIN |

Para visualizar os registros: `npm run db:studio`.

### Massa do Plano de Testes (base-db.json do frontend)

Para executar o Plano de Testes com as mesmas contas e produtos do json-server
(`comprador@gmail.com`, `cliente8@gmail.com`, `artesao1@folcstore.com.br`,
`admin@gmail.com`...), importe o `base-db.json` do frontend (pasta irmã por padrão):

```bash
npm run db:importar-base             # adiciona sem apagar nada; pode repetir
npm run db:importar-base -- --reset  # apaga o banco local antes (equivale ao `npm run produzirDB`)
npm run db:importar-base -- caminho/para/base-db.json
```

Todas as contas importadas usam a senha `SEED_PASSWORD` do `.env`, não a senha
`senha` do json-server (o backend exige no mínimo 8 caracteres). Os ids legados
(`prod-003`, `ord-0014`...) viram UUIDs determinísticos, iguais a cada importação.
## Variáveis de ambiente

As variáveis ficam no arquivo `.env` (criado a partir do `.env.example`). Ele não vai para o Git, então cada pessoa do time cria o seu.

| Variável | Para que serve | Obrigatória | Exemplo |
| --- | --- | --- | --- |
| `PORT` | Porta em que a API escuta | Não (padrão 3003) | `3003` |
| `HOST` | Endereço em que a API escuta | Não (padrão 127.0.0.1) | `127.0.0.1` |
| `DATABASE_URL` | Caminho do banco SQLite | Sim | `"file:./dev.db"` |
| `JWT_SECRET` | Chave que assina os tokens de login (mínimo 32 caracteres) | Sim | gerada com o comando abaixo |
| `FRONTEND_URL` | Endereço do frontend liberado no CORS (só ele pode chamar a API pelo navegador) | Não (padrão http://localhost:3000) | `http://localhost:3000` |
| `RECOMMENDER_URL` | Endereço do serviço Python de recomendações | Não (padrão http://127.0.0.1:3004) | `http://127.0.0.1:3004` |
| `RECOMMENDER_TIMEOUT_MS` | Tempo máximo de espera pelo recomendador, em milissegundos (100 a 120000) | Não (padrão 15000) | `15000` |
| `AUTH_RATE_LIMIT` | Tentativas de cadastro + login por IP a cada 15 minutos | Não (padrão 30) | `30` |
| `SEED_PASSWORD` | Senha das contas fictícias criadas pelo seed (mínimo 8 caracteres) | Só para `npm run db:seed` | uma senha de teste |

Para gerar o `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Nunca publique o `.env`, nem o `JWT_SECRET` ou o `SEED_PASSWORD`.

## Documentação da API (Swagger)

A API tem documentação interativa (Swagger UI) com todas as rotas, descrita no arquivo `docs/openapi.yaml`.

1. Rode `npm run dev`.
2. Abra http://localhost:3003/api-docs
3. Clique em uma rota, depois em **Try it out** e em **Execute** para testar.

Para as rotas com cadeado (que exigem login):

1. Faça login em `POST /api/auth/login` (ou cadastre-se em `POST /api/auth/register`) e copie o `token` da resposta.
2. Clique em **Authorize** no topo da página, cole o token e confirme.
3. O token vale por 1 hora. Depois disso, faça login de novo.

Cada rota só funciona para o perfil certo (COMPRADOR, ARTESAO ou ADMIN). Com o perfil errado a resposta é 403.

O Swagger é montado em `src/app.ts` com o pacote `swagger-ui-express`. O arquivo `docs/openapi.yaml` é lido quando o servidor inicia, então reinicie o servidor depois de editá-lo. Ao criar ou mudar uma rota, atualize esse arquivo junto.

## Arquitetura simples

```text
Requisição HTTP
    -> routes (URL, autenticação e perfil)
    -> controllers (validação da entrada e resposta HTTP)
    -> services (regras de negócio)
    -> repositories (consultas Prisma)
    -> SQLite
```

```text
prisma/
  schema.prisma       tabelas e relacionamentos
  migrations/         histórico de criação do banco
  seed.ts             dados fictícios para começar
src/
  config/             variáveis de ambiente e conexão Prisma
  routes/             endpoints
  controllers/        entrada e saída HTTP
  services/           regras de autenticação e produtos
  repositories/       acesso ao banco
  middlewares/        autenticação, autorização e erros
  validators/         validação com Zod
  errors/             erro com status HTTP
  app.ts              configura Express
  server.ts           conecta ao banco e inicia a porta
tests/
  api.test.ts         testes HTTP com banco temporário separado
scripts/
  migrate.ts          prepara o arquivo SQLite e aplica migrations
```

Exemplo: para mudar a regra de estoque de uma peça única, veja
`src/validators/produto.schema.ts`. Para entender a regra de propriedade do catálogo,
veja `src/services/produto.service.ts`.

O preço é um inteiro em centavos (`8990` = R$ 89,90), evitando erros de arredondamento.
Um produto pertence a uma categoria e a um artesão. Um pedido pertence a um comprador
e possui itens com quantidade e preço registrado no momento da compra (fluxo futuro).
Peças UNICO aceitam estoque 0 ou 1; LOTE aceita estoque não negativo.
Cada item de pedido tem seu ciclo de entrega: `AGUARDANDO_ENVIO` → `ENVIADO` (o artesão
informa o código de rastreio, padrão `AB123456789BR`) → `ENTREGUE` (o comprador confirma).
Não é possível pular etapas nem declarar a postagem duas vezes.
DELETE marca o produto como inativo e o oculta da consulta pública.

## Endpoints implementados

| Método | Rota | Acesso |
| --- | --- | --- |
| GET | /api/health | Público; verifica conexão ao banco |
| POST | /api/auth/register | Público; nome, email, senha, perfil opcional |
| POST | /api/auth/login | Público; email e senha |
| GET | /api/auth/me | Qualquer usuário com JWT |
| GET | /api/categorias | Público |
| GET | /api/produtos | Público; lista paginada |
| GET | /api/produtos/:id | Público; somente produto ativo |
| POST | /api/produtos | ARTESAO |
| PUT | /api/produtos/:id | ARTESAO dono do produto; corpo completo |
| DELETE | /api/produtos/:id | ARTESAO dono do produto |

A tabela acima lista as rotas da base inicial. A lista completa (carrinho, endereços, pedidos e recomendações) está no Swagger, em `/api-docs`.

Filtros de GET `/api/produtos` (todos opcionais e combináveis):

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

Os filtros de texto não diferenciam maiúsculas, no SQLite e no PostgreSQL, mas
diferenciam acentos ("ceramica" não encontra "Cerâmica"). Parâmetro desconhecido
ou preço mínimo maior que o máximo dá 400.
Resposta: `{ dados: [...], pagina, limite, total, totalPaginas }`.

Respostas de erro usam `{ erro: "mensagem" }`, com `detalhes` quando há erro de validação.
Status: 400 entrada inválida; 401 token/login inválido; 403 perfil ou dono incorreto;
404 recurso ausente; 409 duplicidade; 429 muitas tentativas de autenticação.
Cadastro e login compartilham um limite de 30 tentativas por IP a cada 15 minutos
(configurável em `AUTH_RATE_LIMIT`),
armazenado em memória nesta versão local.

## Teste manual completo

Com o servidor aberto, use outro PowerShell. Informe a senha local quando solicitado:

```powershell
$base = 'http://localhost:3003/api'
$senhaLocal = Read-Host 'Senha do artesão definida em SEED_PASSWORD'
$login = Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{
  email = 'artesao@example.com'
  senha = $senhaLocal
} | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.token)" }
Invoke-RestMethod "$base/auth/me" -Headers $headers

$categorias = Invoke-RestMethod "$base/categorias"
$dados = @{
  titulo = 'Vaso de teste'
  descricao = 'Vaso feito manualmente para testar a API.'
  tecnica = 'Barro'
  regiaoProducao = 'Olinda'
  categoriaId = $categorias[0].id
  precoCentavos = 8990
  quantidadeEstoque = 1
  tipo = 'UNICO'
}
$produto = Invoke-RestMethod "$base/produtos" -Method Post -Headers $headers -ContentType 'application/json' -Body ($dados | ConvertTo-Json)
Invoke-RestMethod "$base/produtos?busca=Vaso&regiao=Olinda" | ConvertTo-Json -Depth 6

$dados.precoCentavos = 9500
Invoke-RestMethod "$base/produtos/$($produto.id)" -Method Put -Headers $headers -ContentType 'application/json' -Body ($dados | ConvertTo-Json)
Invoke-RestMethod "$base/produtos/$($produto.id)" -Method Delete -Headers $headers
```

O exemplo cria, consulta, atualiza e desativa apenas o produto de teste criado nele.

## Validação automatizada

```powershell
npm run build
npm test
```

Os testes aplicam as migrations em um banco temporário e removem apenas esse banco
ao terminar. Cobrem autenticação, senha com hash, perfis, propriedade do catálogo,
validação de estoque/preço, busca, filtros, paginação e exclusão lógica.
Para executar a versão compilada: `npm start` depois de `npm run build`.

## Relação com o frontend e o BentoML

| Serviço | Porta local |
| --- | --- |
| Frontend Next.js | 3000 |
| json-server atual do frontend | 3001 |
| Recomendador BentoML | 3002 |
| Este backend Express | 3003 |

Na versão inicial, o frontend
usa `/products`, preços em reais e login simulado por consulta de e-mail/senha.
Este backend usa `/api/produtos`, preços em centavos, paginação e login POST com JWT.
Trocar somente a variável de URL não basta: os services e os tipos do frontend
precisavam ser adaptados. A etapa de compra local já implementou essa adaptação,
incluindo pedidos e endereços; veja `docs/compra-local.md` para o contrato atual.
O BentoML também não está conectado nesta entrega; seus IDs de demonstração precisam
ser alinhados aos produtos do banco caso a equipe opte por usá-lo. A U2 acrescenta
um serviço Python autocontido na porta 3004, que recebe os UUIDs reais do banco.
Ele não depende do BentoML da porta 3002. Veja `docs/arquitetura-u2.md`.

## Próximas pequenas entregas

1. Documentação do deploy. (O Swagger/OpenAPI já está em `/api-docs`; atualize o `docs/openapi.yaml` se as rotas finais mudarem.)
2. Publicação com banco adequado ao ambiente e revisão da estratégia de bloqueio.
4. US05: integrar BentoML e definir correspondência de IDs e fallback.
5. US06: Redis/BullMQ e job de confirmação de pedido.
6. US07: cache com invalidação e indicadores administrativos.

PostgreSQL pode ser adotado quando a equipe precisar de um servidor compartilhado:
essa mudança exige ajustar o provider, URL e migrations; não basta trocar a URL.
Este projeto é uma base local de aprendizado. Deploy, recuperação de senha,
refresh/revogação de tokens e operação com múltiplas instâncias ainda não estão implementados.
