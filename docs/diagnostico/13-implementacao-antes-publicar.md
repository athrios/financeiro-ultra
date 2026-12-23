# Implementação antes de publicar

Registro do desenvolvedor em 23/12/2026. Não é aprovação. Segurança e QA ainda não revisaram esta entrega.

O banco hospedado não foi migrado e nada foi publicado. O Brain, o plano, a modelagem e a especificação de tela não foram editados nesta conclusão.

## O que ficou no ambiente local

- O status do vencimento compara o recebido com a mensalidade da época. Vale o valor vigente no fim do dia 1º, em Brasília. Mudança no próprio dia 1º já vale para aquele mês. Mudança depois do dia 1º não altera o mês corrente.
- Cliente criado depois do dia 1º: no mês de criação, o status acompanha a mensalidade vigente mais recente. A função inicial usava o primeiro valor; a migration `20261223000400` corrige isso.
- Carga inicial: cada cliente que já existia recebeu o valor atual, sem reconstruir pela auditoria.
- Quadro de vencimentos: selo **Atrasado** ao lado de Pendente ou Parcial, a partir do dia seguinte ao vencimento. Cliente inativo não mostra o selo. Liquidado não mostra. O lançamento continua liberado.
- Dia que não cabe no mês: a data calculada é o último dia do mês. O dia cadastrado continua 1–31.
- Sócio com vínculo entra com a mesma leitura do Visualizador, inclusive comprovante. Não lança, não estorna, não grava divisão e não vê o nome do recebedor. Sócio sem `partner_id` continua sem escopo.
- Mês com divisão gravada: o botão Lançar recebimento continua oculto, com a frase "Esta competência já não aceita lançamento."

## Banco

Migrations novas, aplicadas só no Postgres local:

- `supabase/migrations/20261223000200_partner_read.sql`
- `supabase/migrations/20261223000300_client_monthly_values.sql`
- `supabase/migrations/20261223000400_monthly_value_creation_month.sql`

Os dados locais foram preservados: 29 clientes, 25 competências, 1 recebimento e 29 linhas de histórico de mensalidade.

## Testes executados

- `npx tsc --noEmit`: passou.
- `npx vitest run`: 53 arquivos, 960 testes, passou.
- pgTAP `01_catalog.test.sql`: 38 testes, passou.
- pgTAP `14_monthly_values.test.sql`: 8 testes, passou.

## O que não rodou

- A suíte completa `npm run db:test` não foi reexecutada neste banco populado. Ela espera um banco vazio em alguns arquivos de competência.
- Migration no Supabase hospedado. Publicação. Commit.
- Revisão de segurança e QA desta entrega.
- Conferência na tela pelo responsável.
