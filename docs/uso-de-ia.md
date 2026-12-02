# Declaração de uso de IA

## 1. Declaração geral

A equipe utilizou ferramentas de Inteligência Artificial durante o desenvolvimento do Projeto Integrador?

- [x] Sim
- [ ] Não

Caso tenha utilizado, descreva de forma geral como a IA apoiou o desenvolvimento do projeto.

A equipe utilizou Inteligência Artificial (Claude, pelo Claude Code) como assistente para levantar o que o backend Express ainda não cobria em relação ao frontend rodando sobre o json-server, usando o Plano de Testes E2 V1.3 (TC01–TC17) como referência. A IA implementou as partes que faltavam (declaração de postagem, confirmação de recebimento, avaliações, perfil público do artesão e importação da massa de testes), corrigiu falhas encontradas na execução do plano, automatizou o plano com Playwright e revisou um PR de autenticação de outro integrante. Cada mudança foi entregue como pull request separado, com testes, para revisão da equipe.

---

## 2. Ferramentas utilizadas

| Ferramenta | Finalidade de uso | Integrantes que utilizaram |
|---|---|---|
| ChatGPT | | |
| GitHub Copilot | | |
| Gemini | | |
| Claude | Análise do que faltava no backend em relação ao frontend, implementação de endpoints, migrations e testes, execução e automação do Plano de Testes E2, correção de bugs, revisão de código e abertura de pull requests. | Paulo Nery |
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
- As migrations para PostgreSQL foram escritas à mão, no formato do Prisma, sem um PostgreSQL disponível para executá-las. Precisam ser conferidas no deploy.
- Ao trocar de branch, o cliente do Prisma ficava desatualizado e quase todos os testes falhavam. É preciso rodar `npm run db:generate` depois de cada troca.
- A senha do plano (`senha`) não atende ao mínimo de 8 caracteres do backend. As contas importadas usam `senha123`, e o plano precisa ser atualizado.
- O PR #8 foi fechado pela equipe. Sem ele, a automação do Plano de Testes no frontend (`npm run test:plano`) não tem o script que sobe a API com a massa do plano.

---

## 8. Responsabilidade da equipe

A equipe declara que todo conteúdo entregue no projeto foi revisado, compreendido e validado pelos integrantes.

A equipe reconhece que o uso de IA não substitui a responsabilidade técnica sobre o projeto e que todos os integrantes devem ser capazes de explicar as funcionalidades, decisões técnicas, código, integrações e documentação entregues.
