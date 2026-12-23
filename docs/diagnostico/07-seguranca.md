# Parecer de segurança — competência, recebimento e divisão gravada

Parecer do agente `seguranca` em 16/12/2026. Não corrige código, não aplica migration, não lê `.acessos/` e não publica. Não aprova a feature e não autoriza migration no banco hospedado.

## Veredito

Não há achado **alto** ou **crítico** aberto. **BLOQUEIA RELEASE: NÃO.**

A barreira pedida está no banco: o papel sai de `profiles` pelo `auth.uid()` da sessão, a escrita de cadastro e de `due_day` continua em `require_admin()`, e Visualizador e Sócio não ganham a leitura que passou ao Operador. Há um achado baixo de endurecimento, sem caminho de exploração para os papéis da aplicação.

## Escopo conferido

- `docs/diagnostico/03-plano-execucao.md`, seção 8 e a matriz de papéis da seção 6.
- `docs/diagnostico/04-modelagem-dados.md`, RLS, funções e invariantes.
- `docs/diagnostico/06-implementacao.md`.
- `supabase/migrations/20261216000100_competencies_receipts.sql`.
- `supabase/migrations/20261216000200_operator_read.sql`.
- Código novo em `src/server/competencias/`, `src/app/(app)/competencias/`, `src/app/(app)/recebimentos/` e o dia de vencimento no cadastro de cliente.
- Políticas e concessões anteriores que estas migrations alteram (`20261023000200_audit.sql`, `20261023000300_access.sql`, `20261023000500_privileges.sql`, `20261125000200_cad_tables.sql`).
- Asserções de pgTAP em `supabase/tests/database/01_catalog.test.sql`, `02_roles_matrix.test.sql`, `10_cad_roles_matrix.test.sql` e `13_competencies_receipts.test.sql`, lidas como especificação. Esta revisão não reexecutou a suíte.

Decisões usadas: RAT-D009, RAT-D010, RAT-D011, RAT-D015, RAT-D020, RAT-D021 e a resposta de 16/12/2026 (quem lança e o que o Operador lê). O efeito de a data de vencimento passar, e o dia 29, 30 ou 31 num mês curto, continuam **DECISÃO PENDENTE**. O código não inventa atraso nem empurra o dia para o fim do mês.

## Controles que se sustentam

### Papel no banco

`private.has_role` lê `profiles` ativo com `id = auth.uid()`. `can_operate()` é Administrador ou Operador. `can_read_business()` acrescenta o Visualizador. O papel Sócio não passa em nenhuma das três. Perfil inativo também não. O JWT não escolhe o papel da aplicação.

As funções novas chamam a checagem na entrada: `confirm_receipt` e `mark_receipt_reversed` usam `require_operate()`; `record_division` e `save_client` usam `require_admin()`; `ensure_competencies` exige `can_read_business()`. As Server Actions repetem o mesmo corte (`authorizeOperate` e `authorizeAdmin`) com o cliente da sessão, que usa a chave publishable e o cookie. A página não é a barreira.

### Leitura do Operador, sem escrita

`20261216000200_operator_read.sql` troca o `SELECT` de `partner_aliases`, `receivers`, `receiver_identifiers` e `audit_logs` para `can_operate()`. `client_aliases` fica com o Operador em todas as linhas e, para quem só tem `can_read_business()`, só as ativas. Não há política de `INSERT`, `UPDATE` ou `DELETE`. O `GRANT` dessas tabelas continua só `SELECT` para `authenticated`.

`public.search_aliases` devolve vazio quando `can_operate()` falha, antes da consulta. Visualizador, Sócio, sem papel e inativo não leem recebedor, Pix, conta, apelido de sócio nem auditoria. O pgTAP de `10_cad_roles_matrix.test.sql` e `02_roles_matrix.test.sql` afirma essa matriz, inclusive a escrita direta recusada e a recusa de o Operador inserir em `audit_logs` ou alterar o próprio papel.

As telas de gravar sócio, recebedor e cliente seguem em `guardAdminPage` e `authorizeAdmin`. A lista e o detalhe abrem para o Operador.

### Funções privilegiadas

As implementações estão em `private`, com `SECURITY DEFINER` e `search_path` vazio. Os invólucros em `public` são `SECURITY INVOKER` e só encaminham a chamada. `anon` não executa os invólucros. O schema `private` não está em `schemas` do `config.toml`. `split_equally`, as guardas e os asserts não entram na lista de `EXECUTE` de `authenticated` em `01_catalog.test.sql`. Nenhuma função `SECURITY DEFINER` fica em `public`.

`confirm_receipt` não recebe parcela. `record_division` calcula `private.split_equally` dentro da função. O diálogo de gravar a divisão envia o id da competência e o motivo.

### Trilha

`audit_logs` continua com bloqueio de `UPDATE`, `DELETE` e `TRUNCATE`. `authenticated` não tem escrita nessa tabela. As quatro tabelas novas têm `audit_row_change` e `prevent_truncate`. Confirmar, marcar Estornado e gravar a divisão passam por `set_audit_context`: motivo vazio não impede a ação; motivo informado vai para a trilha. A criação do mês usa origem `SYSTEM` e não herda o motivo do lançamento da mesma transação.

### Imutabilidade da divisão e reembolso

`receipt_allocations` não tem `UPDATE` nem `DELETE` para `authenticated`. O `INSERT` direto também não. A guarda de insert exige o GUC local `app.recording_division = on`, ligado só no trecho de `record_division`, depois de `require_admin()`. `UPDATE` e `DELETE` caem em `prevent_mutation`. A restrição diferida recusa o commit se a soma, o centavo ou o conjunto de sócios não fecharem.

`mark_receipt_reversed` muda o estado do recebimento e, se já existe parcela, insere `reversal_obligations` com o valor da parcela, o devedor e o `receiver_id` do recebimento. Não há `UPDATE` em `receipt_allocations`. Não nasce recebimento novo, valor negativo, `paid_at` nem status de pagamento. A segunda marca para em `ALREADY_REVERSED`. A restrição diferida recusa obrigação que não copie a parcela.

### Dia de vencimento

`due_day` é coluna de `clients`, nula ou de 1 a 31. Só `save_client` a grava, e a primeira instrução dessa função é `require_admin()`. Não há `GRANT` de `UPDATE` em `clients` para `authenticated`. A tela de edição usa `guardAdminPage`. O pgTAP recusa o Operador. A consulta mostra o dia no mês e deixa a data vazia quando o dia não cabe. Não há frase de atraso.

## Achados

### SEG-CR-01 · baixo

- **Evidência:** `private.competencies_guard` em `supabase/migrations/20261216000100_competencies_receipts.sql`. Depois de recusar `DELETE` e mudança de `id`, `period_month` e `created_at`, a função só impede alterar `division_recorded_at` quando o valor antigo já está preenchido. A primeira passagem de nulo para um instante é aceita em qualquer `UPDATE`. O GUC `app.recording_division` protege o insert em `receipt_allocations`, não esta coluna.
- **Cenário:** hoje `authenticated`, `anon` e `service_role` não têm `UPDATE` em `competencies`. O único caminho da aplicação é `record_division`, que exige Administrador e grava as parcelas na mesma transação. O cenário aparece se uma função futura, rodando como dono da tabela, der `UPDATE` nessa coluna fora do ato.
- **Impacto:** a competência deixaria de aceitar lançamento sem o conjunto de parcelas. Não há exploração com os papéis atuais.
- **Correção recomendada:** na guarda, aceitar a primeira escrita de `division_recorded_at` só com um GUC local ligado por `record_division`, no mesmo desenho de `app.recording_division`.
- **Como validar:** como `authenticated`, `UPDATE` em `competencies` continua `42501`. Como dono da tabela, `UPDATE` que preenche `division_recorded_at` sem o GUC é recusado; `record_division` pelo Administrador continua gravando o instante e as parcelas.

## Riscos residuais

- A trilha que o Operador passa a ler contém o retrato das linhas auditadas: Pix, conta, documento e também mudança de papel. É a leitura pedida em 16/12/2026. `profiles` de outras pessoas continua fora do `SELECT` do Operador.
- O ato é irreversível. A tela mostra o conjunto antes de confirmar; o banco recalcula na hora do ato e não aceita a parcela vinda do navegador. Se outro Administrador alterar as indicações entre a abertura da tela e a confirmação, o valor gravado é o da hora do ato.
- O recebimento e a obrigação trazem `receiver_id`. O Visualizador lê essas tabelas, como a modelagem manda, e não lê a linha de `receivers` nem o identificador. A tela não mostra o rótulo do recebedor para ele.
- `ensure_competencies` insere o horizonte para quem já lê o negócio, inclusive o Visualizador. Não recebe mês escolhido pelo cliente. O autor da linha de auditoria é quem abriu a lista; a origem fica `SYSTEM`.
- O papel Sócio continua sem dado de negócio. O que ele verá segue **DECISÃO PENDENTE** (P-02b).

## Áreas não verificadas

- Banco hospedado e publicação. As migrations estão no repositório; este parecer não as aplicou.
- Reexecução do pgTAP, do Vitest e do fluxo no navegador. O registro do desenvolvedor diz que a suíte local passou.
- Varredura de dependências, comprovantes e o fluxo de senha, que esta fronteira não altera.
- Chamada ao endpoint GraphQL. O papel e o RLS da API REST são os mesmos; não houve prova separada.

## Revalidação 23/12/2026

Revalidação do agente `seguranca`, só leitura de código. Não corrige código, não aplica migration, não lê `.acessos/`, não conecta no banco hospedado e não publica. Não autoriza migration hospedada nem publicação. O parecer de 16/12/2026 continua valendo; esta seção trata só do delta.

### Veredito

O delta não abre caminho de escrita nem de leitura novo para os papéis da aplicação. Não há achado **alto** ou **crítico**. **BLOQUEIA RELEASE: NÃO.** O SEG-CR-01 (baixo) continua aberto e o delta não o agrava.

### Delta conferido

- `supabase/migrations/20261223000100_deferred_trigger_definer.sql`.
- As três funções e os três gatilhos adiados em `supabase/migrations/20261216000100_competencies_receipts.sql`, mais o bloco de `REVOKE`/`GRANT` do fim da migration.
- `supabase/tests/database/01_catalog.test.sql` e `13_competencies_receipts.test.sql`, lidos como especificação. A suíte não foi reexecutada.
- `src/domain/competencias/payment-status.ts`, `listDueDates` em `src/server/competencias/competencias.ts`, `src/app/(app)/competencias/[id]/page.tsx` e `src/app/(app)/competencias/_components/situation-badges.tsx`.
- `src/app/(app)/recebimentos/_components/receipt-form.tsx`, `src/components/form/confirm-dialog.tsx` e `confirmReceiptAction` em `src/app/(app)/recebimentos/actions.ts`.

### Funções de gatilho adiado com SECURITY DEFINER

- **Execução direta por `authenticated`:** não há. As três funções e `private.assert_reversal_set` têm `REVOKE EXECUTE ... FROM PUBLIC` e nenhum `GRANT` posterior. O `GRANT USAGE ON SCHEMA private` dá acesso ao schema, não à função. A lista fechada de `EXECUTE` de `authenticated` em `private`, no `01_catalog.test.sql`, não inclui nenhuma delas; função nova ou concessão nova faz o teste falhar. Além disso, função que devolve `trigger` não pode ser chamada por `SELECT`: o PostgreSQL recusa fora de gatilho. `anon` não usa o schema `private`.
- **Uso em gatilho criado por terceiro:** `CREATE TRIGGER` exige `EXECUTE` na função e privilégio `TRIGGER` na tabela. `authenticated` não tem nenhum dos dois; o `01_catalog.test.sql` afirma a falta de `TRIGGER` em todas as tabelas de `public`. O PostgREST não executa DDL.
- **search_path:** o `CREATE` das três funções declara `security definer` e `set search_path = ''`. O `ALTER FUNCTION ... SECURITY DEFINER` da migration nova só troca esse atributo e preserva o `proconfig`. Todas as referências do corpo são qualificadas (`public.`, `private.`). O teste "Toda função SECURITY DEFINER fixa o search_path" cobre `public` e `private`.
- **Escrita fora do ato:** os corpos só fazem `SELECT`, `RAISE` e `RETURN NULL`. Não há `INSERT`, `UPDATE`, `DELETE`, `set_config` nem SQL dinâmico. `private.assert_reversal_set` continua `SECURITY INVOKER` e também só lê; chamada de dentro da função definidora, roda com o dono. Os gatilhos continuam disparando só após `INSERT` em `receipt_allocations` e `reversal_obligations` e após `INSERT`/`UPDATE` em `receipts`. Essas escritas seguem fechadas para `authenticated` (sem `GRANT` de escrita, sem política de escrita) e passam pelas guardas de GUC (`app.recording_division`, `app.recording_reversal`) dentro de `record_division` e `mark_receipt_reversed`. A mudança altera só o papel com que a conferência roda no commit, não quem consegue escrever. Nenhuma das três faz `UPDATE` em `competencies`; o cenário do SEG-CR-01 não muda.
- **Efeito colateral positivo:** rodando como dono, a conferência lê as tabelas sem o filtro de RLS do chamador. Antes, a leitura de `receivers` e das parcelas dependia do papel de quem confirmava. As mensagens de erro são fixas e não devolvem dado lido.

### Status do pagamento no quadro de vencimentos

- A soma usa os recebimentos que `listReceipts` já traz para a página, filtrados por cliente e por `CONFIRMED`, em centavos inteiros (`parseMoney` e `sumCents`). Estornado fica de fora. A comparação é com `default_monthly_value` lido de `clients` no mesmo pedido. Não há coluna, gravação nem parâmetro vindo do navegador.
- Quem lê: a página usa `guardPage` e o cliente da sessão. `clients` e `receipts` têm `SELECT` só por `can_read_business()`. O Visualizador já lia a mensalidade (lista de clientes) e os valores dos recebimentos; o rótulo não lhe mostra dado novo. O Sócio não recebe linha do banco. O recebedor continua escondido de quem não opera.
- Não há regra de atraso nem tratamento de mês curto. A data vazia quando o dia não cabe segue como no parecer de 16/12; esses dois pontos continuam **DECISÃO PENDENTE**.

### Modal de confirmação fora do formulário

O `ConfirmActionDialog` agora é irmão do `<form>` de lançamento, não filho. O formulário externo só faz `preventDefault` e abre o diálogo quando `canConfirm`. O envio real sai do `<form action>` do próprio diálogo, com os campos ocultos e o motivo. A barreira não está no cliente: `confirmReceiptAction` chama `authorizeOperate()` antes de ler o formulário, revalida valor, data e competência aberta no servidor, e a RPC `confirm_receipt` repete `require_operate()` no banco. O navegador continua sem enviar parcela. O motivo vazio não impede a ação (RAT-D021).

### Achados

#### SEG-RV-01 · baixo

- **Evidência:** `13_competencies_receipts.test.sql` força só `receipts_assert_reversal` com `set constraints ... immediate` sob `authenticated` (linhas 107 a 110). As chamadas de `record_division` e de `mark_receipt_reversed` com parcela gravada não forçam `receipt_allocations_assert_set` nem `reversal_obligations_assert_set` antes do fim do teste, e o pgTAP não comita. A falha 42501 que motivou a migration nasceu justamente de um gatilho adiado que a suíte não disparava com esse papel.
- **Cenário:** uma mudança futura em uma das funções de conferência (voltar a `SECURITY INVOKER`, chamar outra função de `private` sem concessão) passaria na suíte e só apareceria no commit real.
- **Impacto:** disponibilidade e integridade do processo. O Administrador não conseguiria gravar a divisão, ou o Operador não conseguiria marcar Estornado depois da divisão. Não há caminho de exploração nem perda de dado; o commit é recusado inteiro.
- **Correção recomendada:** no `13_competencies_receipts.test.sql`, depois de `record_division` e de `mark_receipt_reversed` com parcela, ainda como `authenticated`, um `lives_ok` de `set constraints all immediate` seguido de `set constraints all deferred`. Opcional: afirmar no catálogo que as três funções são `prosecdef` e que `authenticated` não tem `EXECUTE` nelas.
- **Como validar:** a suíte passa com a migration nova. Revertendo localmente uma das três para `SECURITY INVOKER`, o teste correspondente falha com 42501.

#### SEG-RV-02 · informativo

- **Evidência:** `paymentStatus` compara a soma com a mensalidade **atual** do cliente, não com a vigente naquele mês. Mudar `default_monthly_value` muda o rótulo de competências anteriores.
- **Impacto:** só leitura. O rótulo não alimenta divisão, obrigação nem liquidação e não é gravado. A escrita da mensalidade continua só em `save_client` com `require_admin()` e auditoria. Não é vulnerabilidade; fica registrado para quem ler o quadro como histórico. Se o rótulo precisar refletir o valor da época, é **DECISÃO PENDENTE** de produto.

#### SEG-RV-03 · informativo

- **Evidência:** o `SECURITY DEFINER` aparece duas vezes: no `CREATE` de `20261216000100_competencies_receipts.sql` e no `ALTER` de `20261223000100_deferred_trigger_definer.sql`. As três migrations de competência ainda estão fora do controle de versão e, pelo registro, só foram aplicadas no Postgres local.
- **Impacto:** nenhum em banco novo; o `ALTER` repete o atributo sem efeito. Num banco que já tivesse a versão antiga de `20261216000100`, o `ALTER` corrige. O ponto é de processo: antes da publicação, as duas devem seguir juntas e na ordem, com a autorização do responsável.

### Riscos residuais

- As três funções passam a rodar como o dono das tabelas. Hoje isso é seguro porque só leem. Qualquer escrita acrescentada depois nesses corpos rodaria com privilégio de dono, fora das guardas de papel. Mudança nelas precisa de nova revisão de segurança.
- O comportamento depende de o dono das funções ignorar o RLS das tabelas, como as demais funções de `private` já pressupõem. Não há `FORCE ROW LEVEL SECURITY` nas migrations.
- SEG-CR-01 continua aberto, como em 16/12/2026.

### Não verificado

- Banco hospedado, papel dono das funções no projeto hospedado e publicação. Nada foi aplicado nem publicado; esta revisão não autoriza nenhum dos dois.
- Reexecução do pgTAP, do Vitest e do fluxo no navegador. A confirmação validada pelo responsável em 23/12/2026 no ambiente local não foi reproduzida aqui.
- `record_division` e `mark_receipt_reversed` com commit real sob `authenticated` depois da migration nova (ver SEG-RV-01).
- Varredura de dependências, comprovantes, fluxo de senha e GraphQL, fora deste delta.
