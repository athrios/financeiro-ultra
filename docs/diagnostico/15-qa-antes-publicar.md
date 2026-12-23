# QA — antes de publicar (23/12/2026)

| Campo | Valor |
|---|---|
| Agente | `qa` |
| Data | 23/12/2026 |
| Entrada | `docs/diagnostico/13-implementacao-antes-publicar.md`; regras em `docs/diagnostico/10-plano-antes-publicar.md` seção 3, itens 1 a 16; tela em `docs/diagnostico/12-ui-antes-publicar.md`; modelagem `docs/diagnostico/11-modelagem-antes-publicar.md`; parecer `docs/diagnostico/14-seguranca-antes-publicar.md` |
| Escopo | As quatro mudanças de 23/12/2026, só no ambiente local |
| O que esta passagem não fez | Não corrigiu código. Não aplicou migration. Não leu `.acessos/`. Não rodou `supabase db reset`, `migration down` nem truncate. Não entrou de novo com senha. Não autoriza publicação nem migration hospedada |

## Resultado

**APROVADO COM RESSALVAS**

As quatro mudanças conferem com as respostas do responsável nos pontos que esta passagem conseguiu provar: status com a mensalidade da época, selo Atrasado, mês curto e leitura do Sócio igual à do Visualizador, sem escrita. Os dados locais permaneceram: 29 clientes, 25 competências, 1 recebimento de Ateliê Norte Ltda (R$ 100,00 em 16/12/2026) e 29 linhas de histórico.

As ressalvas são de cobertura, não de defeito encontrado: a tela do Sócio não foi aberta nesta passagem; o banco populado não tem mês com divisão gravada; o único cliente inativo não tem dia de vencimento; a mensalidade dos 29 clientes não foi alterada para preservar o dado; a suíte `npm run db:test` completa não rodou.

Este arquivo **não** autoriza publicação nem migration no banco hospedado.

## Suítes

| Suíte | Resultado |
|---|---|
| `npx tsc --noEmit` | Passou (código 0) |
| `npx vitest run` | 53 arquivos, 960 testes, passou |
| pgTAP `01_catalog.test.sql` | 38 testes, passou |
| pgTAP `14_monthly_values.test.sql` | 8 testes, passou |
| `npx supabase test db --local` nos dois arquivos acima | `Files=2, Tests=46, Result: PASS` |
| `npm run db:test` | Não rodou, de propósito, neste banco populado |

Depois dos pgTAP e das tentativas de escrita desfeitas, a contagem continuou 29 / 25 / 1 / 29.

## Conferência no Postgres local (só leitura, e escritas desfeitas)

- Carga inicial: as 29 linhas de `client_monthly_values` têm `valid_from = '-infinity'`. O valor mais recente de cada cliente coincide com `clients.default_monthly_value`.
- `monthly_values_for_period('2026-12-01')` e `('2027-02-01')` devolveram, para Academia do Morro Exemplo, Ateliê Norte Ltda, Construtora do Lago Ltda e Consultório Vista Ltda, o mesmo valor atual (563,00 / 843,00 / 551,00 / 888,00).
- Ateliê Norte Ltda: mensalidade da época 843,00, recebido 100,00 → Parcial. Dia 10, data 10/12/2026, hoje 23/12/2026 → Atrasado. Confere com a tela.
- Academia do Morro Exemplo: dia 5, sem recebimento → Pendente Atrasado. Construtora do Lago Ltda: dia 25, ainda não venceu em 23/12. Consultório Vista Ltda: dia 30, 30/12/2026, ainda não venceu.
- Quatro clientes ativos com dia 30. Nenhum com dia 31. Dois sem dia (Pessoa Exemplo ativo; Cliente Antigo Ltda inativo).
- `private.can_read_business()` no banco local inclui `PARTNER`. `private.can_operate()` continua só Administrador e Operador.
- Sócio com vínculo e Visualizador, no papel `authenticated`, leram as mesmas contagens: 29 clientes, 3 sócios, 51 indicações, 25 competências, 1 recebimento, 29 históricos, 29 valores de época, 1 apelido de cliente visível, 0 recebedor, 0 identificador, 0 apelido de sócio, 0 auditoria, 0 comprovante, 0 `search_aliases`.
- Sócio: `confirm_receipt` → `OPERATE_REQUIRED`; `mark_receipt_reversed` → `OPERATE_REQUIRED`; `record_division` → `ADMIN_REQUIRED`; `INSERT` direto em `client_monthly_values` → permissão recusada. Tudo em transação desfeita.
- Administrador: `confirm_receipt` de R$ 10,00 em Academia do Morro Exemplo (Pendente Atrasado) foi aceito dentro de transação desfeita. Depois do `ROLLBACK` o recebimento continuou sendo só o de Ateliê Norte Ltda.
- Perfis ativos neste banco: 1 Administrador, 1 Operador, 1 Visualizador, 1 Sócio com `partner_id` e cadastro de sócio ativo. Nenhum Sócio sem `partner_id`. A constraint `profiles_partner_role_requires_partner` impede esse perfil.

## Matriz de testes

| ID | Cenário | Esperado | Obtido | Status | Evidência |
|---|---|---|---|---|---|
| Q01 | Status usa a mensalidade da época | Valor vigente no fim do dia 1º, em Brasília | `monthly_values_for_period` corta no início do dia 2 em `America/Sao_Paulo`. `listDueDates` chama essa função. `paymentStatus` compara o recebido com esse valor | PASSOU | Função no banco local; `competencias.ts`; `payment-status.ts` |
| Q02 | Mudança depois do dia 1º não altera o mês corrente | Dezembro continua no valor anterior; janeiro lê o novo | pgTAP: mudança para 1200,00 depois do dia 1º; dezembro lê 1000,00; janeiro lê 1200,00 | PASSOU | `14_monthly_values.test.sql` |
| Q03 | Mudança no próprio dia 1º já vale | O valor novo entra naquele mês | pgTAP: linha em 01/12/2026 15:00−03; dezembro lê 1100,00 | PASSOU | `14_monthly_values.test.sql` |
| Q04 | Cliente criado depois do dia 1º | No mês de criação acompanha a mensalidade atual, inclusive se mudar ainda nesse mês | pgTAP: criado com 800,00 lê 800,00; depois de 900,00 dezembro lê 900,00. A migration `20261223000400` usa a linha mais recente | PASSOU | `14_monthly_values.test.sql`; função no banco local |
| Q05 | Carga inicial sem reconstruir pela auditoria | Meses antigos ficam com o valor do dia da implantação | 29 clientes, 29 linhas `'-infinity'`, valor igual ao atual. A função lê essa linha para dezembro e fevereiro | PASSOU | Consulta local |
| Q06 | Status continua sem gravação | Nenhum status, multa ou juros gravado | Sem coluna de status ou atraso. O quadro calcula na leitura | PASSOU | Catálogo; `page.tsx` da competência |
| Q07 | Atrasado ao lado de Pendente ou Parcial a partir do dia seguinte | Academia dia 5 e Ateliê dia 10, em 23/12/2026 | Tela com Administrador: Pendente Atrasado e Parcial Atrasado. `isOverdue` exige `today > dueDate` e status diferente de Liquidado | PASSOU | Evidência de tela já obtida; `payment-status.test.ts`; `page.tsx` |
| Q08 | No próprio dia do vencimento, sem Atrasado | Consultório dia 30 em 23/12 ainda não; no dia 30 também não | Tela: Consultório Vista Ltda Pendente, sem Atrasado. Teste: no próprio dia `isOverdue` é falso | PASSOU | Evidência de tela; `payment-status.test.ts` |
| Q09 | Data futura sem Atrasado | Construtora dia 25 em 23/12 | Tela: Pendente, sem Atrasado | PASSOU | Evidência de tela |
| Q10 | Cliente inativo sem Atrasado | Só o selo do status | A página exige `row.active`. O único inativo deste banco não tem dia, então não entra no quadro | RESSALVA | `competencias/[id]/page.tsx`; consulta local. Sem linha inativa com dia vencido |
| Q11 | Liquidado nunca mostra Atrasado | Só o selo Liquidado | `isOverdue` devolve falso para `SETTLED`. Neste banco não há cliente Liquidado em dezembro para ver na tela | RESSALVA | `payment-status.test.ts`. Sem exemplo na tela |
| Q12 | Atraso não impede lançamento | Competência aberta continua aceitando | `confirm_receipt` não olha vencimento. Lançamento de Academia (Atrasado) aceito e desfeito. Tela de dezembro continua com o mês aberto | PASSOU | RPC local com `ROLLBACK`; `confirm_receipt` |
| Q13 | Atraso só no quadro | Sem selo na lista, no formulário, na ficha nem no Dashboard | `Atrasado` só existe em `situation-badges.tsx` e na célula Status do quadro | PASSOU | Grep em `src` |
| Q14 | Dia 30 em fevereiro de 2027 | Data 28/02/2027; coluna Dia continua 30 | Tela: clientes de dia 30 mostram 28/02/2027 e Pendente, sem Atrasado. `dueDateInMonth(30, 2027-02)` = `2027-02-28` | PASSOU | Evidência de tela; `calendar.test.ts` |
| Q15 | Formulário de lançamento no mês curto | "Dia de vencimento: 30 (28/02/2027)" | Tela de fevereiro, Consultório Vista Ltda, com esse texto. O formulário usa a mesma `dueDateInMonth` | PASSOU | Evidência de tela; `receipt-form.tsx` |
| Q16 | Cadastro do cliente no mês curto | Continua o inteiro gravado | Detalhe do cliente mostra `client.dueDay` sem ajuste. Banco não altera `due_day` | PASSOU | `clientes/[id]/page.tsx`; comentário da coluna no banco local |
| Q17 | Dia 29 em fevereiro bissexto e dia 31 em abril | 29/02/2028 e 30/04 | Testes de domínio cobrem 29/02/2028, 28/02/2027, 30/04/2027 e 28/02/2026 | PASSOU | `calendar.test.ts`. Sem dia 31 neste banco |
| Q18 | Sócio com vínculo lê o mesmo que o Visualizador | Mesmas tabelas e funções de leitura de negócio | Contagens iguais no banco local. Menu do Sócio igual ao do Visualizador nos testes de autorização | PASSOU | Consulta `authenticated`; `authorization.test.ts` |
| Q19 | Sócio sem lançar, sem estornar, sem gravar divisão | Recusa no banco | `OPERATE_REQUIRED` / `ADMIN_REQUIRED`. `canOperate` falso esconde botões e a coluna Recebedor | PASSOU | RPC local com `ROLLBACK`; páginas de competência e recebimento |
| Q20 | Sócio sem nome do recebedor | Sem coluna, sem linha, sem bloco Reembolso | `showReceiver = canOperate`. RLS: Sócio lê 0 recebedor | PASSOU | `receipt-table.tsx`; `recebimentos/[id]/page.tsx`; consulta local |
| Q21 | Sócio sem `partner_id` continua sem escopo | Tela sem menu e sem dado | Layout e `decideAccess` tratam `PARTNER` sem `partner_id`. Vitest cobre. Neste banco o perfil não existe | PASSOU | `layout.tsx`; `authorization.test.ts`; constraint |
| Q22 | Sócio com cadastro de sócio inativo | Continua lendo como o Visualizador | `can_read_business()` não olha `partners.active`. O único login de Sócio deste banco está com cadastro ativo | RESSALVA | Função no banco; resposta 14. Sem login de cadastro inativo |
| Q23 | Tela do Sócio | Shell, menu, quadro, sem botões de escrita | Código e Vitest conferem. Esta passagem não abriu o navegador como Sócio | RESSALVA | Sem nova sessão. Pedido: não entrar de novo com senha |
| Q24 | Visualizador não ganha leitura nova na mudança 4 | Continua o que já lia | A função só acrescenta `PARTNER`. Visualizador leu 0 recebedor e 0 auditoria | PASSOU | Consulta local. pgTAP `02` e `10` não reexecutados aqui |
| Q25 | Mês com divisão gravada | Botão Lançar recebimento oculto; frase para quem opera | Código: botão só com `canOperate && open`; frase com `canOperate && !open`. Neste banco as 25 competências estão abertas | RESSALVA | `competencias/[id]/page.tsx`. Sem mês fechado para ver na tela |
| Q26 | Tipos e Vitest | Passam | `tsc` código 0; 960 testes | PASSOU | Esta execução |
| Q27 | Catálogo e histórico | Passam no banco populado | 38 + 8 testes | PASSOU | `npx supabase test db --local` |
| Q28 | Dados preservados | 29 clientes, 25 competências, 1 recebimento | Contagem igual antes e depois | PASSOU | Consulta local |
| Q29 | Nomes fictícios | RAT-D019 | Clientes e sócios citados são fictícios | PASSOU | Consulta local; testes |
| Q30 | Sem migration hospedada e sem publicação | Nada aplicado fora do Postgres local | Esta passagem não conectou no hospedado e não publica | PASSOU | Esta execução |

## Regressão

Fora do caminho principal das quatro mudanças:

- Horizonte, lista de competências e selo de mês corrente permanecem em `competencias/page.tsx`.
- Formulário de lançamento continua exigindo competência, cliente, recebedor, valor e data no mês. O texto do vencimento só ganhou a data ajustada.
- Detalhe do cliente continua mostrando o dia gravado e o botão Editar só para Administrador. Nomes de sócio com link só para Administrador e Operador (`canOpenPartner`).
- `paymentStatus` manteve Pendente / Parcial / Liquidado, inclusive um centavo abaixo e valor acima.
- Estornado continua fora da soma confirmada (`payment-status.test.ts`).
- `can_operate()`, `require_operate()` e `require_admin()` não foram redefinidos pelas migrations novas.
- Catálogo: RLS, `anon` sem acesso, lista de funções, 14 tabelas auditadas, bucket privado.
- Vitest inteiro: 53 arquivos, 960 testes, inclusive autorização, comprovante, calendário e status.

## Bugs

Nenhum bug novo nesta passagem.

QA-02 permanece como o responsável pediu no item 1: no mês fechado o botão some e a frase continua. Não é regressão desta entrega. Não foi reobservado na tela porque não há mês com divisão gravada neste banco.

Achados já registrados pela segurança, sem falha funcional nesta QA:

- SEG-AP-01 (baixo): pgTAP ainda não cobre lado a lado, como `authenticated`, a leitura do histórico e a recusa de estorno e divisão pelo Sócio. Esta QA fechou parte disso com consulta local desfeita; a suíte automática continua incompleta.
- SEG-AP-02 (informativo): `listDueDates` cai no valor atual se a função de período omitir o cliente. Nesta base a função devolveu os 29 clientes.
- SEG-AP-03 (informativo): comentário antigo em `src/app/api/comprovantes/[id]/url/route.ts`. O código já lê `PROOF_READ_ROLES`, com `PARTNER`.

## Cobertura não realizada

| O que | Por quê |
|---|---|
| Nova sessão no navegador, inclusive Sócio, Visualizador e Operador | O pedido proibiu entrar de novo com senha. A evidência de tela usada é a já obtida com Administrador em 23/12/2026 |
| Mês com divisão gravada na tela | As 25 competências locais estão abertas. Gravar divisão alteraria o dado que deve ser preservado |
| Cliente inativo com dia vencido no quadro | O único inativo (Cliente Antigo Ltda) não tem dia de vencimento |
| Cliente Liquidado sem Atrasado na tela | Em dezembro o único recebimento deixa Ateliê Norte Ltda em Parcial |
| Alterar a mensalidade de um dos 29 clientes e reabrir o quadro | Preservar os dados locais. A regra ficou no pgTAP `14`, com transação desfeita |
| Cliente novo depois do dia 1º na tela | Exigiria criar cliente neste banco |
| Sócio com cadastro inativo e Sócio sem `partner_id` | Não há esses perfis. Criá-los alteraria o banco |
| `npm run db:test` completo | O pedido proibiu neste banco populado. Alguns arquivos de competência esperam banco vazio |
| pgTAP `02`, `06`, `10` e `13` | Fora da lista pedida. A leitura e a recusa do Sócio foram conferidas direto no Postgres local |
| Comprovante pela URL assinada como Sócio | Sem sessão nova e sem arquivo de comprovante neste banco (`proof_files` = 0) |
| Dia 31 em abril e 29/02/2028 na tela | Não há cliente com dia 31; 2028 não é o horizonte visível pedido |
| Atraso de dia 30 em fevereiro a partir de 01/03/2027 | A data de hoje é 23/12/2026 |
| Parecer de publicação | Fora do papel do QA. Este arquivo não autoriza publicar |

## Resultado final

**APROVADO COM RESSALVAS**

As ressalvas aceitáveis para o responsável decidir são de cobertura (tela do Sócio, mês fechado, inativo com dia, suíte pgTAP completa em banco limpo). Nenhum critério de aceite das quatro mudanças falhou no que foi executado. Publicação e migration hospedada continuam dependendo de pedido explícito do responsável.
