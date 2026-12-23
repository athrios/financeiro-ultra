# Parecer de segurança — antes de publicar (23/12/2026)

Parecer independente do agente `seguranca`. Somente leitura de código. Não corrige código, não aplica migration, não lê `.acessos/`, não conecta no banco hospedado, não publica e não roda `db reset`. Não autoriza migration hospedada nem publicação.

Escopo: as quatro mudanças registradas em `docs/diagnostico/13-implementacao-antes-publicar.md`, só no ambiente local. Fontes: `10-plano-antes-publicar.md`, `11-modelagem-antes-publicar.md`, `12-ui-antes-publicar.md`, migrations `20261223000200_partner_read.sql`, `20261223000300_client_monthly_values.sql` e `20261223000400_monthly_value_creation_month.sql`, políticas anteriores que `can_read_business()` alcança, código de autorização, comprovante, quadro de vencimentos e testes lidos como especificação. Esta revisão não reexecutou pgTAP, Vitest nem o navegador.

SEG-CR-01 e SEG-RV-01 ficam para depois da publicação. Esta entrega não os agrava (seção própria abaixo).

## Veredito

As quatro mudanças mantêm a escrita fechada no banco e igualam a leitura do Sócio à do Visualizador, sem abrir recebedor, auditoria nem apelido de sócio. Não há achado **alto** ou **crítico**. **BLOQUEIA RELEASE: NÃO.**

Este parecer **não** autoriza aplicar migration no banco hospedado nem publicar. A suíte pgTAP completa em banco local limpo continua pendente no registro do desenvolvedor. QA ainda não revisou esta entrega.

## O que se sustenta

### Histórico `public.client_monthly_values`

- RLS ligado. Única política: `SELECT` para `authenticated` com `private.can_read_business()`.
- `REVOKE ALL` de `public`, `anon`, `authenticated` e `service_role`. `GRANT SELECT` só para `authenticated`. Não há `GRANT` de `INSERT`, `UPDATE` nem `DELETE`.
- Sem política de escrita: mesmo com privilégio hipotético, o RLS recusaria a linha.
- Guarda `BEFORE INSERT`: exige o GUC local `app.recording_monthly_value = true`, recusa `valid_from` infinito fora da carga e exige o valor igual ao `default_monthly_value` atual do cliente.
- `UPDATE`/`DELETE` caem em `prevent_mutation`. `TRUNCATE` cai em `prevent_truncate`.
- O gatilho em `clients` não é `DEFERRABLE` nem `SECURITY DEFINER`. Pela aplicação, `clients` só muda por `save_client` / `set_client_active`, e `authenticated` não tem escrita direta em `clients`.
- `authenticated` não executa `private.clients_capture_monthly_value`, `private.client_monthly_values_guard_insert` nem `private.load_initial_monthly_values` (lista fechada do `01_catalog.test.sql`).
- Auditoria: `audit_row_change('client_monthly_value')`. A carga inicial grava contexto `SCRIPT`.

Escrita direta no histórico, pelos papéis da aplicação: recusada. O teste `14_monthly_values.test.sql` afirma a inserção direta recusada com `42501`. Esse arquivo roda como dono da tabela, então prova a guarda, não o `GRANT`. O `GRANT` fica no catálogo (`authenticated` não escreve em tabela de `public`, salvo colunas de `proof_files`).

### Leitura `public.monthly_values_for_period`

- `SECURITY INVOKER`, `STABLE`, `search_path` vazio.
- `REVOKE EXECUTE` de `public`. `GRANT EXECUTE` só para `authenticated`. A migration `20261223000400` reaplica as duas concessões depois do `CREATE OR REPLACE`.
- O corpo só lê `client_monthly_values`. O RLS dessa tabela vale para quem chama. Sem `can_read_business()`, o resultado é vazio.
- Devolve `client_id` e `monthly_value` em texto. Não devolve recebedor, Pix, conta, apelido de sócio, auditoria nem perfil de outra pessoa.
- Quem já lê o negócio já lia `clients.default_monthly_value`. A função entrega o valor da época, da mesma classe de dado.

A função não vaza dado além do que o papel de leitura de negócio já lê. `anon` continua sem executar função de `public`, pela lista do catálogo.

### Sócio com a leitura do Visualizador

`20261223000200_partner_read.sql` redefine `private.can_read_business()` para `has_role(ADMINISTRATOR, OPERATOR, VIEWER, PARTNER)`. Mesma assinatura, `SECURITY DEFINER`, `search_path` vazio. `REVOKE`/`GRANT` reaplicados. A função não olha `partners.active` nem `current_partner_id()`, conforme a resposta 14. `has_role` exige perfil ativo: login inativo continua sem dado.

`can_operate()`, `is_admin()`, `require_operate()` e `require_admin()` não mudam. Políticas de `receivers`, `receiver_identifiers`, `partner_aliases` e `audit_logs` continuam em `can_operate()`. `search_aliases` continua vazio sem `can_operate()`.

Efeito da redefinição, conferido nas políticas vigentes:

| Objeto | Sócio depois |
|---|---|
| `partners`, `clients`, `client_partners`, competências, recebimentos, parcelas, obrigações | lê, como o Visualizador |
| `client_aliases` | só os ativos |
| `client_monthly_values` e `monthly_values_for_period` | lê |
| `proof_files` e bucket `proofs` (leitura) | lê |
| `search_clients` | devolve linhas |
| `ensure_competencies` | executa (horizonte, origem `SYSTEM`) |
| `receivers`, `receiver_identifiers`, `partner_aliases`, `audit_logs` | continua sem ler |
| `search_aliases` | continua vazio |
| Qualquer RPC de escrita, envio de comprovante, `save_client` | continua recusado |

Na aplicação: menu do Sócio igual ao do Visualizador; `PROOF_READ_ROLES` inclui `PARTNER`; `PROOF_UPLOAD_ROLES` não inclui; `authorizeOperate` e `authorizeAdmin` recusam o Sócio; `showReceiver` e o bloco de reembolso seguem `canOperate`; nomes de sócio no detalhe do cliente ficam sem link (`canOpenPartner` só Admin/Operador); apelidos inativos continuam ocultos.

O Visualizador não ganha política nova. A mudança 4 só acrescenta `PARTNER` em `can_read_business()`. As asserções do Visualizador em `02_roles_matrix` e `10_cad_roles_matrix` permanecem as de leitura anterior.

### Sócio sem `partner_id`

A constraint `profiles_partner_role_requires_partner` impede `role = PARTNER` com `partner_id` nulo. Na aplicação, `isPartnerWithoutScope` e o layout devolvem `PartnerNoScopeState`, sem menu. No banco, um perfil `PARTNER` ativo passaria em `can_read_business()` só pelo papel. Com a constraint vigente, esse perfil não existe.

### Atraso e mês curto

O selo **Atrasado** é cálculo de tela. `confirm_receipt` continua com `require_operate()` e sem olhar vencimento. Cliente inativo não mostra o selo. O dia gravado em `clients.due_day` não muda. `dueDateInMonth` só ajusta a data calculada para o último dia do mês.

### SEG-CR-01 e SEG-RV-01

- **SEG-CR-01** (`competencies_guard` e a primeira escrita de `division_recorded_at`): as migrations novas não alteram `competencies`, a guarda nem `record_division`. Sem agravamento.
- **SEG-RV-01** (cobertura das conferências adiadas): as três funções continuam `SECURITY DEFINER` como em `20261223000100`. O gatilho novo do histórico não é adiado nem `SECURITY DEFINER`. Sem agravamento.

Os dois achados baixos seguem abertos, como combinado, para depois da publicação.

## Achados

### SEG-AP-01 · baixo

- **Evidência:** `14_monthly_values.test.sql` tem 8 testes, todos no papel dono. Não há `SET ROLE authenticated` para Visualizador, Sócio, inativo ou `anon` em `client_monthly_values` nem em `monthly_values_for_period`. `06_proof_files_storage.test.sql` afirma que o Sócio lê comprovante e objeto, e não afirma que o Sócio é recusado no `INSERT` do bucket. `13_competencies_receipts.test.sql` afirma que o Sócio não confirma recebimento e não lê `receivers`; não chama `record_division` nem `mark_receipt_reversed` como Sócio. A modelagem pedia Sócio com cadastro inativo lendo o mesmo que o Visualizador, e login inativo sem linha; esses dois casos não aparecem nos arquivos lidos. O registro da implementação diz que `npm run db:test` completo não rodou neste banco.
- **Cenário:** uma migration futura que concedesse escrita no histórico, ou que incluísse o Sócio em `can_operate()`, poderia passar nos testes desta entrega.
- **Impacto:** a barreira atual está no SQL. Falta a prova automática lado a lado. Não há exploração com o código lido.
- **Correção recomendada:** no pgTAP, como `authenticated`: Visualizador e Sócio leem o histórico e a função; inativo e `anon` não leem; `INSERT`/`UPDATE`/`DELETE` no histórico recusados; Sócio recusado em `record_division`, `mark_receipt_reversed` e envio de comprovante; Sócio com cadastro inativo e login ativo lê como o Visualizador; Sócio com login inativo lê zero. Rodar `npm run db:test` em banco local limpo.
- **Como validar:** a suíte completa passa. Trocar localmente o `GRANT SELECT` do histórico por `GRANT INSERT` faz o teste novo falhar.

### SEG-AP-02 · informativo

- **Evidência:** `listDueDates` em `src/server/competencias/competencias.ts` usa `monthlyValueMap.get(client.id) ?? moneyText(client.default_monthly_value)`.
- **Cenário:** se a função de período omitir um cliente, o quadro volta a comparar com a mensalidade atual.
- **Impacto:** só o rótulo. Não grava status, divisão nem recebimento. A escrita da mensalidade continua no Administrador.
- **Correção recomendada:** se a linha da época faltar, tratar como falha de leitura em vez de cair no valor atual.
- **Como validar:** cliente com histórico; a função devolve o valor da época; o quadro não usa `default_monthly_value` nesse cliente.

### SEG-AP-03 · informativo

- **Evidência:** o comentário de `src/app/api/comprovantes/[id]/url/route.ts` ainda diz que o Sócio é recusado até P-02b. O código já coloca `PARTNER` em `PROOF_READ_ROLES`. A barreira real é o RLS (`can_read_business()` e `proof_readable`).
- **Impacto:** nenhum no acesso. O comentário descreve a regra antiga.
- **Correção recomendada:** atualizar o comentário para a leitura do Sócio, só leitura.
- **Como validar:** o comentário cita o Sócio na leitura; `PROOF_UPLOAD_ROLES` continua sem `PARTNER`.

### SEG-AP-04 · informativo

- **Evidência:** a mudança 1 concede `SELECT` em `client_monthly_values` a quem passa em `can_read_business()`, inclusive o Visualizador. Antes, o valor passado só existia na auditoria, que o Visualizador não lê. A modelagem já registrou o ponto (seção 2.4). Cada valor passado foi, na época, o valor atual que esse papel lia em `clients`.
- **Impacto:** leitura a mais da mesma classe de dado, necessária para o rótulo da época. A mudança 4 em si não amplia o Visualizador.
- **Correção recomendada:** nenhuma, salvo o responsável restringir o histórico a quem opera. Isso seria decisão nova.
- **Como validar:** Visualizador lê o histórico; continua sem `audit_logs`.

## Controles pedidos nesta revisão

| Pergunta | Resultado |
|---|---|
| RLS do histórico | Ligado; `SELECT` só com `can_read_business()` |
| `GRANT` do histórico | Só `SELECT` para `authenticated`; escrita revogada inclusive de `service_role` |
| Histórico aceita escrita direta | Não, para os papéis da aplicação |
| Função de leitura vaza além do papel | Não: `INVOKER` + RLS; devolve só cliente e valor |
| Sócio passou a escrever | Não |
| Sócio vê recebedor | Não (RLS `can_operate()`; tela sem coluna) |
| Sócio vê auditoria | Não |
| Sócio vê apelido de sócio | Não (`partner_aliases` e `search_aliases`) |
| Sócio sem `partner_id` | Sem escopo na aplicação; constraint impede o perfil |
| Visualizador ganha leitura nova na mudança 4 | Não |
| SEG-CR-01 / SEG-RV-01 agravados | Não |

## BLOQUEIA RELEASE: NÃO

Nenhum achado alto ou crítico. Os itens baixos e informativos não impedem o parecer de segurança desta entrega. A publicação e a migration hospedada continuam dependendo de pedido explícito do responsável, da suíte pgTAP completa em banco limpo e do QA.

## Riscos residuais

- Igualar o Sócio ao Visualizador inclui comprovante e documento completo do cliente (RAT-D023). Foi a leitura pedida.
- O recebimento continua trazendo `receiver_id`. O Sócio, como o Visualizador, lê o identificador e não lê a linha de `receivers`. A tela não mostra o nome.
- `ensure_competencies` passa a inserir o horizonte também quando o Sócio abre a lista. Já era assim para o Visualizador. Origem `SYSTEM`.
- `monthly_values_for_period` não exige que `p_period_month` seja o dia 1. A aplicação envia o primeiro dia. Uma chamada direta com outro dia desloca o corte; o dado devolvido continua sendo mensalidade que o papel já lê.
- Dono da tabela e rotinas `SECURITY DEFINER` de cadastro seguem fora do RLS, como no restante do sistema. Não há `FORCE ROW LEVEL SECURITY`.
- SEG-CR-01 e SEG-RV-01 continuam abertos, sem agravamento.

## Áreas não verificadas

- Banco hospedado, publicação e aplicação das três migrations novas fora do Postgres local.
- Reexecução de `npm run db:test`, Vitest, `tsc` e fluxo no navegador. Os resultados do registro do desenvolvedor não foram reproduzidos aqui.
- Consulta ao catálogo vivo do Postgres local (privilégios efetivos depois das migrations). A evidência é o SQL versionado e os testes lidos.
- GraphQL, varredura de dependências e fluxo de senha, fora deste delta.
- Conferência visual do selo Atrasado, do mês curto e da entrada do Sócio. Isso cabe ao QA e ao responsável.

Este documento não aprova a entrega, não autoriza migration hospedada e não autoriza publicação.
