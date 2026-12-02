# Revisão e simplificação

## Mudanças aplicadas

- Frontend: a rota antiga `/customer/pagamento` redireciona ao checkout principal.
  Foi removido um segundo fluxo de criação de pedidos sem baixa de estoque e o
  alias `CompraProduto = any` utilizado exclusivamente por esse fluxo.
- Frontend: recomendações passam a filtrar disponibilidade em todos os caminhos,
  inclusive produtos relacionados e mais vendidos. IDs disponíveis são indexados
  com Set, evitando uma busca linear no catálogo para cada produto vendido.
- Frontend: a home consulta os pedidos uma vez e deriva o histórico do comprador
  dessa resposta. Antes fazia duas chamadas contendo dados sobrepostos. A montagem
  dos cards agora preserva a ordem dos IDs recomendados com Map.

## Pendências que exigem implementação de funcionalidade

Atualização da etapa de compra local: os itens 1 e 2 abaixo foram resolvidos para
cadastro/login e compra com Express. Carrinho persistido, transação, idempotência
e integração estão descritos em `compra-local.md`. O texto abaixo registra o
diagnóstico histórico que motivou essa implementação.

1. O checkout principal ainda cria pedidos e baixa estoque em requisições separadas
   ao json-server. Transação no backend, validação de preço/estoque e idempotência
   são necessárias para impedir vendas simultâneas da última unidade e duplicação
   ao repetir uma compra após falha parcial. Remover a rota antiga não resolve isso.
2. O login do frontend ainda é uma simulação com json-server e precisa migrar para
   os endpoints JWT do Express antes de uso real.

## Testes

No frontend (Node.js 22.6+ para executar TypeScript nativamente):

```powershell
node --experimental-strip-types --test tests/recommendation.test.mjs
npx tsc --noEmit
```

No backend:

```powershell
npm run build
npm test
```
