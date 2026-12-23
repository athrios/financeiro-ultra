# Implementação — competência, recebimento e divisão gravada

Registro do desenvolvedor em 16/12/2026. Não é aprovação. Segurança e QA ainda não revisaram.

O banco hospedado não foi migrado e nada foi publicado. O Brain e os planos aprovados de FND-001 e CAD-001 não foram editados.

## O que ficou no repositório

- Competências do mês civil corrente em `America/Sao_Paulo` até o mesmo mês dois anos à frente, inclusive. Não há botão de abrir mês. `ensure_competencies` completa o horizonte na leitura.
- Recebimento manual para Administrador e Operador, com prévia recalculada no servidor e rótulo **Prévia**. O navegador não envia parcela.
- Marca **Estornado**. Depois da divisão gravada, as obrigações vão para `reversal_obligations` e `receipt_allocations` não muda.
- **Gravar a divisão** só do Administrador, com confirmação do conjunto. Depois, **Divisão gravada**. A competência recusa lançamento novo e um segundo ato.
- `clients.due_day`, gravado só pelo Administrador. Dia que não cabe no mês: a data calculada fica vazia e o inteiro permanece. Sem frase de atraso e sem regra de mês curto.
- Operador lê cadastro, recebedor, identificador, apelido e auditoria. Não vê botões de gravar e não passa em `require_admin`. Visualizador não ganha essa leitura. Papel Sócio continua sem dado de negócio.
- Dinheiro em `numeric(14,2)` e divisão por `splitEqually` / `private.split_equally`. Auditoria append-only, motivo opcional.
- `/apuracao`, dashboard com números, compensações, importação, usuários e parâmetros continuam como estavam.

## Arquivos principais

- `supabase/migrations/20261216000100_competencies_receipts.sql`
- `supabase/migrations/20261216000200_operator_read.sql`
- `supabase/tests/database/13_competencies_receipts.test.sql`
- `src/domain/competencias/`
- `src/server/competencias/competencias.ts`
- `src/app/(app)/competencias/` e `src/app/(app)/recebimentos/`
- Dia de vencimento e leitura do Operador nos cadastros que já existiam (`clientes`, `configuracoes/socios`, `configuracoes/aliases`)

## Testes executados

- `npx tsc --noEmit`: passou.
- `npm test`: 52 arquivos, 945 testes, passou.
- `npm run db:test`: passou depois de aplicar as duas migrations **no Postgres local** (`supabase migration up --local`). Resultado: 13 arquivos, 1323 testes, `Result: PASS`.

## O que não rodou

- Migration no Supabase hospedado. Não houve `db push`, publicação nem reset do banco remoto.
- Revisão de segurança e QA.
- A tela no navegador nesta entrega: a verificação foi tipo, suíte unitária e pgTAP local.

## Banco

As migrations estão no repositório. No ambiente local de desenvolvimento elas foram aplicadas para o pgTAP poder enxergar as funções novas. O banco hospedado permanece na migration anterior.
