# Declaração de uso de IA

## 1. Declaração geral

A equipe utilizou ferramentas de Inteligência Artificial durante o desenvolvimento do Projeto Integrador?

- [x] Sim
- [ ] Não

Caso tenha utilizado, descreva de forma geral como a IA apoiou o desenvolvimento do projeto.

A equipe utilizou Inteligência Artificial (Claude, pelo Claude Code) como assistente para levantar o que o backend Express ainda não cobria em relação ao frontend rodando sobre o json-server, usando o Plano de Testes E2 V1.3 (TC01–TC17) como referência. A IA implementou as partes que faltavam (declaração de postagem, confirmação de recebimento, avaliações, perfil público do artesão e importação da massa de testes), corrigiu falhas encontradas na execução do plano, automatizou o plano com Playwright e revisou um PR de autenticação de outro integrante. Depois, no fork da equipe, completou os filtros do catálogo, reorganizou o código no padrão route → controller → service → repository e atualizou o README. Cada mudança foi entregue como pull request separado, com testes, para revisão da equipe.

---

## 2. Ferramentas utilizadas

| Ferramenta | Finalidade de uso | Integrantes que utilizaram |
|---|---|---|
| ChatGPT | | |
| GitHub Copilot | | |
| Gemini | | |
| Claude | Análise do que faltava no backend em relação ao frontend, implementação de endpoints, migrations e testes, execução e automação do Plano de Testes E2, filtros do catálogo, refatoração em camadas, validação no PostgreSQL, correção de bugs, revisão de código e abertura de pull requests. | Paulo Nery |
| Outra | | |

---

## 3. Registro dos principais usos

| Data | Ferramenta | Uso realizado | Parte do projeto impactada | Resultado incorporado? | Revisão feita pela equipe |
|---|---|---|---|---|---|
| 29/11/2026 | Claude | Configuração do ambiente local com frontend, backend e recomendador conectados, e execução do Plano de Testes E2 contra o Express. Resultado inicial: 9 casos passando e 7 falhando (TC02, 03, 05, 12, 13, 14, 16). | Ambiente, Testes | Sim | A equipe definiu as permissões antes do início (fork + PR, uso da massa do `base-db.json`, senha `senha123` para as contas do plano). |
| 29/11/2026 | Claude | Script `prisma/importar-base-db.ts` (`npm run db:importar-base`) que importa o `base-db.json` do frontend para o banco do Express, com ids legados convertidos em UUIDs determinísticos e preços convertidos para centavos (PR #5). | Banco de dados, Massa de testes | Sim | PR revisado e aceito pela equipe. |
| 29/11/2026 | Claude | Declaração de postagem pelo artesão (`PATCH /api/artesao/pedidos/itens/:id/postagem`) e confirmação de recebimento pelo comprador (`PATCH /api/pedidos/itens/:id/recebimento`), com situação de entrega por item do pedido e validação do código de rastreio (PR #6). | Backend, Pedidos, Banco de dados | Sim | PR revisado e aceito pela equipe. |
| 29/11/2026 | Claude | Avaliações de itens entregues (`GET/POST /api/avaliacoes`), reputação do artesão calculada no banco e perfil público do artesão com região de produção e biografia (PR #7). | Backend, Avaliações, Banco de dados | Sim | PR revisado e aceito pela equipe. |
| 29/11/2026 | Claude | Massa completa do Plano de Testes e script `tests/iniciar-plano.mjs`, que sobe a API com um banco temporário a cada execução (PR #8). | Testes, Massa de dados | Não | A equipe fechou o PR por enquanto. |
| 29/11/2026 | Claude | Correção do login, que aplicava a regra de tamanho de senha do cadastro e devolvia 400 em vez de 401 para senha errada curta (TC16) (PR #9). | Backend, Autenticação | Sim | Após o PR #4 entrar, o PR foi refeito para tratar só senhas acima de 72 bytes (limite do bcrypt). Aceito pela equipe. |
| 29/11/2026 | Claude | Limite de tentativas de login e cadastro configurável pela variável `AUTH_RATE_LIMIT` (PR #10). | Backend, Autenticação, Configuração | Sim | PR revisado e aceito pela equipe. |
| 30/11/2026 | Claude | Revisão do PR #4 (senha forte, validação de CPF e claims no JWT), com execução dos testes e checagem de compatibilidade com o frontend. | Backend, Autenticação | Sim | O integrante revisou o parecer antes de aprovar o PR #4. |
| 30/11/2026 | Claude | Ajustes do review do PR #4: token volta a levar só o id do usuário e os testes de autenticação passam a rodar isolados e em qualquer ordem (PR #11). | Backend, Autenticação, Testes | Sim | PR revisado e aceito pela equipe. |
| 30/11/2026 | Claude | Avaliação das combinações de frontend e backend em relação à Definition of Done. | Gestão de Projeto / Documentação | Sim | A equipe usa o resultado para decidir os próximos passos. |
| 01/12/2026 | Claude | Esta declaração de uso de IA (PR #12). | Documentação | Sim | O integrante marcou os itens da seção 6. |
| 02/12/2026 | Claude | Sincronização dos forks com o repositório original e merge, no fork, dos PRs que estavam pendentes (exceto o #8). | Versionamento | Sim | A equipe escolheu reaproveitar os forks existentes e deixar o #8 de fora. |
| 02/12/2026 | Claude | Filtros do catálogo em `GET /api/produtos`: faixa de preço, matéria-prima, tipo, só com estoque e ordenação. Corrige a busca, que no PostgreSQL diferenciava maiúsculas de minúsculas (PR #2 do fork). | Backend, Catálogo | Sim | PR aceito no fork. |
| 02/12/2026 | Claude | Conferência do padrão route → controller → service → repository do exemplo `entregav2.zip`. Rotas com lógica passaram para controllers e services (PR #3 do fork), e o Prisma passou a ser usado só nos repositories (PR #4 do fork). | Backend, Arquitetura | Sim | PRs aceitos no fork. Os testes passam antes e depois. |
| 02/12/2026 | Claude | README do backend reescrito (PR #5 do fork). | README | Sim | PR aceito no fork. |
| 02/12/2026 | Claude | Execução de todos os testes: 49 do backend, 3 do recomendador em Python, 4 do cache com Redis, migrations e filtros num PostgreSQL 16 temporário, e as suítes do frontend. | Testes | Sim | Resultado registrado nos PRs e nesta declaração. |

---

## 4. Prompts ou descrições relevantes

### Prompt 1

Prompt ou descrição:

> "change whaterever's needed to make them run locally and connected to each other. Then try to perform the tests, keeping in mind that some of the default emails and password differ on Plano de Testes E2 V1.3 from the current repo, then check whatever's left to implement on the backend and implement it, then what's broken and fix it. Create pull requests for each major change, following good practices. The purpose of this is to check what's not ready on the backend that's already working on the frontend if using json-server and do pull requests to finish the backend."

Como a resposta foi utilizada:

> A IA executou o Plano de Testes contra o Express, levantou o que faltava (envio, recebimento, avaliações, perfil do artesão e massa de testes) e o que estava quebrado (mensagem de login, categorias e limite de tentativas), e abriu um pull request por mudança, com testes e descrição. Com todos os PRs aplicados, o plano passou de 9 para 16 casos aprovados, ficando só o TC10 pendente de decisão da equipe.

### Prompt 2

Prompt ou descrição:

> "faça um review do pr Implementação do schema do banco de dados e validação/autenticação usando tokens"

Como a resposta foi utilizada:

> A revisão rodou os testes do PR e encontrou que a nova validação de CPF quebrava o teste E2E de compra do frontend (CPF inválido nos dados de teste), que as regras de senha forte não existiam no formulário, que nome, e-mail e perfil no token ficavam expostos sem uso e que os testes dependiam da ordem de execução.

### Prompt 3

Prompt ou descrição:

> "aceite o pr a altere os seus prs, depois crie um pr fazendo as correções nesse pr"

Como a resposta foi utilizada:

> O PR #4 foi aprovado, o PR #9 foi refeito sobre ele e os ajustes do review viraram o PR #11 no backend e o PR #6 no frontend.

### Prompt 4

Prompt ou descrição:

> "faça um fork do front e do back para a gente pode continuar o trabalho e dar pr a vontade. aceite os pr pendentes. termine de implementar os filtros no backend e cheque se são usados corretamente no front. verifique se a logica no backend segue a logica route->controller->service->repository como no exemplo do programa em entregav2.zip. finalmente atualize o README. faça prs em partes"

Como a resposta foi utilizada:

> Os filtros foram completados no backend e a vitrine do frontend passou a usá-los. A conferência das camadas encontrou Prisma em services, em um controller e no cache, e 7 rotas com lógica própria. Isso foi corrigido em dois PRs separados, sem mudar o comportamento da API. O `entregav2.zip` foi usado só como referência de organização do código.

---

## 5. Partes do projeto que tiveram apoio de IA

Marquem os itens em que houve uso de IA.

- [x] Entendimento do problema
- [ ] Pesquisa técnica
- [ ] Prototipação de telas
- [ ] Estruturação do frontend
- [ ] Componentização
- [x] Tipagem TypeScript
- [x] Consumo de API
- [ ] Fake API
- [x] Backend
- [x] Banco de dados
- [x] Autenticação
- [ ] Carrinho
- [x] Pedidos
- [ ] Recomendação
- [ ] Processamento assíncrono
- [ ] Cache
- [x] Testes
- [x] Documentação
- [x] README
- [ ] Deploy
- [x] Correção de bugs
- [x] Outro: revisão de código e abertura de pull requests

---

## 6. Validação humana

A equipe declara que:

- [x] Todo código gerado ou sugerido por IA foi revisado pelos integrantes.
- [x] O código incorporado foi testado antes da entrega.
- [x] A equipe compreende as partes implementadas com apoio de IA.
- [x] A equipe está apta a explicar tecnicamente as decisões tomadas.
- [x] Nenhuma parte relevante foi incorporada sem análise, adaptação ou validação.
- [x] As limitações, erros ou sugestões inadequadas da IA foram avaliadas pela equipe.

---

## 7. Limitações e problemas encontrados

Registro da equipe:

- A primeira versão da correção das mensagens de login no frontend quebrou um teste E2E existente, que esperava o comportamento antigo. O teste foi atualizado no mesmo PR.
- Dois PRs (#7 e #10) alteravam a mesma linha de imports em `routes/index.ts`. A IA moveu o import do #10 para que os dois pudessem entrar em qualquer ordem.
- As migrations para PostgreSQL foram escritas à mão, no formato do Prisma, sem um PostgreSQL disponível para executá-las. Em 02/12 elas foram aplicadas num PostgreSQL 16 temporário (Docker) e o banco ficou igual ao `schema.prisma`.
- Ao trocar de branch, o cliente do Prisma ficava desatualizado e quase todos os testes falhavam. É preciso rodar `npm run db:generate` depois de cada troca.
- A senha do plano (`senha`) não atende ao mínimo de 8 caracteres do backend. As contas importadas usam `senha123`, e o plano precisa ser atualizado.
- O PR #8 foi fechado pela equipe. Sem ele, a automação do Plano de Testes no frontend (`npm run test:plano`) não tem o script que sobe a API com a massa do plano. Com o script copiado temporariamente, 12 dos 17 casos passam; TC05, TC06, TC12 e TC13 dependem dos dados que só o importador do #8 traz.
- Parte das violações do padrão de camadas (Prisma em services e rotas com lógica) veio dos próprios PRs #6 e #7 gerados pela IA. Só apareceram na conferência pedida depois.
- A busca por texto funcionava no SQLite e falhava no PostgreSQL ("barro" não achava "Vaso de Barro"). Os testes só rodavam em SQLite, por isso o erro passou despercebido até o teste no PostgreSQL.
- A busca ainda diferencia acentos ("ceramica" não acha "Cerâmica").

---

## 8. Responsabilidade da equipe

A equipe declara que todo conteúdo entregue no projeto foi revisado, compreendido e validado pelos integrantes.

A equipe reconhece que o uso de IA não substitui a responsabilidade técnica sobre o projeto e que todos os integrantes devem ser capazes de explicar as funcionalidades, decisões técnicas, código, integrações e documentação entregues.
