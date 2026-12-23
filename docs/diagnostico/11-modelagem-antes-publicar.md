# Modelagem de dados antes de publicar — mensalidade da época, atraso, mês curto e leitura do Sócio

| Campo | Valor |
|---|---|
| Agente | `modelagem-dados` |
| Data | 23/12/2026 |
| Entrada | `docs/diagnostico/10-plano-antes-publicar.md` (seção 3, itens 1 a 14; seção 5); `docs/diagnostico/04-modelagem-dados.md`; migrations ativas até `20261223000100_deferred_trigger_definer.sql`; `brain-mensalidades-rateio/00-MOC.md` e `11-Decisoes.md` |
| Autorização | O responsável autorizou em 23/12/2026 a modelagem e o desenho das telas, só no ambiente local. Não autoriza implementação, migration hospedada nem publicação |
| Saída | Este arquivo. Não contém SQL pronto, não cria arquivo em `supabase/migrations/`, não aplica banco, não altera o Brain nem o plano |
| Gate | Seção 11. Esta modelagem **não se aprova** |

## Como ler

- **FATO** — o que o schema ativo, o código ou um RAT mostra hoje.
- **RESPOSTA** — respostas do responsável de 23/12/2026, seção 3 do plano. Mandam aqui. **Não são RAT.**
- **PROPOSTA** — escolha técnica deste arquivo. Só vale se o responsável aprovar.
- **DECISÃO PENDENTE** — a modelagem para nesse ponto e não escolhe.

Empresa única, sem `organization_id` (RAT-D010). Dinheiro em `numeric(14,2)`; nunca `float`. Nada aqui grava status, divisão, percentual, multa, juros ou atraso.

### Onde as respostas corrigem o plano

O plano foi escrito antes de parte das respostas. Duas propostas dele ficaram superadas; esta modelagem segue as respostas:

| Plano | Resposta que manda | Efeito aqui |
|---|---|---|
| 5.2: aplicar atraso também a cliente inativo | Item 13: cliente inativo não mostra atraso | O cálculo do atraso exclui cliente inativo (seção 4) |
| 5.4: Sócio com cadastro de sócio inativo fica sem dado; `can_read_business()` usaria `current_partner_id()` | Item 14: continua com a leitura do Visualizador | `can_read_business()` **não** olha o cadastro do sócio (seção 6) |

---

## 1. Diagnóstico do modelo atual

**FATO.** `public.clients.default_monthly_value numeric(14,2)`, maior que zero, é o único lugar da mensalidade. Só `private.save_client` (com `require_admin()`) a grava pela aplicação. O seed local (`supabase/seed.sql`) insere em `clients` direto.

**FATO.** `listDueDates` (`src/server/competencias/competencias.ts`) lê `default_monthly_value` atual para todo mês. A página da competência chama `paymentStatus(recebido confirmado, mensalidade atual)`. O status não é gravado.

**FATO.** `public.clients.due_day smallint`, nulo ou 1–31 (`clients_due_day_range`). Comentário da coluna: "Não é data por competência e não mede atraso." A data é calculada na aplicação (`dueDateInMonth`), que devolve nulo quando o dia não cabe no mês.

**FATO.** `private.can_read_business()` = `has_role(ADMINISTRATOR, OPERATOR, VIEWER)`. `has_role` exige só `profiles.active` e o papel; não olha `partners.active`. `private.current_partner_id()` exige perfil e cadastro de sócio ativos. Nenhuma política usa `current_partner_id()`.

**FATO.** `audit_logs` guarda os `UPDATE` de `clients` com antes e depois. A resposta 11 manda **não** reconstruir valores antigos por ela.

### Fragilidades

| ID | Fragilidade | Tratamento |
|---|---|---|
| F-01 | Sem dado guardado, o sistema não sabe a mensalidade de um mês passado | Histórico só de inclusão (seção 2.1) |
| F-02 | Gravar o histórico só dentro de `save_client` deixa de fora o seed e SQL direto, e o histórico pode divergir do valor atual | Gatilho comum em `clients` grava a linha em qualquer caminho de escrita (seção 2.3) |
| F-03 | Corte do mês pelo fuso da sessão (UTC) pega o mês errado na virada | Corte fixo em `America/Sao_Paulo`, como `private.civil_date` |
| F-04 | Usar `current_partner_id()` no novo `can_read_business()` contrariaria a resposta 14 | Só acrescentar `PARTNER` à lista de `has_role` |
| F-05 | Gatilho adiado `SECURITY DEFINER` repetiria o cenário de SEG-RV-01 | Nenhum gatilho novo é adiado nem `SECURITY DEFINER` (seção 2.3) |

---

## 2. Mudança 1 — mensalidade da época

### 2.1 Entidade nova: `public.client_monthly_values`

**PROPOSTA.** Uma linha por valor que a mensalidade de um cliente assumiu, com o instante a partir do qual vale. Só inclusão. Sem status, sem percentual, sem ligação com divisão, recebimento ou competência.

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `id` | `uuid` | não | PK, `gen_random_uuid()`. Exigido pela auditoria genérica |
| `client_id` | `uuid` | não | FK `clients(id)` `ON DELETE RESTRICT` |
| `monthly_value` | `numeric(14,2)` | não | `> 0`. Igual ao `default_monthly_value` do cliente no momento da gravação |
| `valid_from` | `timestamptz` | não | Instante em que o valor passou a vigorar. Carga inicial: `'-infinity'`. Demais linhas: `clock_timestamp()` da gravação |
| `created_at` | `timestamptz` | não | `now()`. Na carga inicial, o dia em que a migration rodou (rastreio, não regra) |

Sem `updated_at`: a linha não muda. Sem `organization_id`. Sem coluna de mês: o mês é derivado na leitura a partir de `valid_from`, para que as duas pendências da seção 2.5 não mudem a estrutura.

**Por que `timestamptz` e não "mês a partir do qual vale".** Guardar o mês já calculado fixaria, na gravação, a resposta às pendências da seção 2.5. Com o instante, a regra fica toda na leitura, e trocar a regra não exige migrar dados.

**Por que `'-infinity'` na carga inicial.** A resposta 11 manda que os meses antigos fiquem com o valor do dia da implantação. `'-infinity'` é anterior a qualquer mês, então toda competência anterior à primeira mudança lê esse valor, sem data inventada.

### 2.2 Invariantes

| ID | Invariante | Onde |
|---|---|---|
| MV-01 | `monthly_value > 0`, `numeric(14,2)` | `CHECK` |
| MV-02 | Um instante por cliente: único `(client_id, valid_from)` | índice único |
| MV-03 | No máximo uma linha `'-infinity'` por cliente (decorre de MV-02) | índice único |
| MV-04 | Fora da migration, `valid_from` não é `'-infinity'` nem infinito positivo | guarda de inserção |
| MV-05 | Linha só nasce pelo gatilho de `clients` (GUC local `app.recording_monthly_value`, mesmo padrão de `app.recording_division`) | guarda de inserção |
| MV-06 | O valor inserido é o `default_monthly_value` atual do cliente | guarda de inserção (o gatilho `AFTER` já enxerga a linha nova) |
| MV-07 | Sem `UPDATE`, `DELETE` nem `TRUNCATE` | `prevent_mutation`, `prevent_truncate` |
| MV-08 | Todo cliente tem ao menos uma linha, e a de maior `valid_from` tem o valor atual de `clients` | carga inicial + gatilho em `INSERT` e em mudança de valor; teste pgTAP |
| MV-09 | Nenhum status, atraso ou percentual é gravado | ausência de coluna; catálogo |

### 2.3 Quem grava

**PROPOSTA.** Gatilho comum `AFTER INSERT OR UPDATE OF default_monthly_value ON public.clients FOR EACH ROW`, com `WHEN` que só dispara no `INSERT` ou quando `old.default_monthly_value IS DISTINCT FROM new.default_monthly_value`. A função liga o GUC local, insere `(client_id, monthly_value, valid_from = clock_timestamp())` e desliga o GUC.

- **Não** é `DEFERRABLE` e **não** é `SECURITY DEFINER`. Pela aplicação, o único caminho que escreve em `clients` é `private.save_client`, que já roda como dono; o gatilho herda esse papel. `authenticated` não tem `INSERT`/`UPDATE` em `clients`. Assim não se repete o cenário de SEG-RV-01 (seção 8 do plano).
- `save_client` **não muda** de assinatura nem de corpo. Continua `require_admin()`, `assert_version` e trava `FOR NO KEY UPDATE` do cliente, o que serializa duas mudanças do mesmo cliente.
- `set_client_active` não toca a mensalidade: não gera linha.
- `UPDATE` que repete o mesmo valor (o `save_client` manda todas as colunas no `SET`) não gera linha, por causa do `WHEN`.
- Seed e SQL direto (papel `postgres`) também passam pelo gatilho: o histórico não diverge do valor atual.

**Quem não grava.** `authenticated`, `anon` e `service_role`: sem `GRANT` de escrita e sem política de escrita. Revogar de `service_role` como em `20261216000100_competencies_receipts.sql` (seção 8 daquele arquivo), porque `service_role` mantém os padrões do Supabase.

### 2.4 Quem lê

**PROPOSTA.** Política `SELECT` para `authenticated` com `(select private.can_read_business())`, a mesma de `clients`. `GRANT SELECT` só.

- Administrador, Operador, Visualizador e, com a mudança 4, Sócio.
- **Ponto para a aprovação e para a segurança, não pendente:** o Visualizador passa a ler valores passados da mensalidade, que antes só existiam na auditoria (que ele não lê). É a mesma classe de dado que ele já lê hoje em `clients.default_monthly_value`, e cada valor passado foi, na sua época, o valor atual que ele lia. Sem essa leitura, o rótulo que ele vê no quadro ficaria errado. A restrição "Visualizador não ganha leitura nova" está no item 4 do pedido (mudança 4); a mudança 4 em si não amplia o Visualizador.

### 2.5 Regra de leitura e pendências

**RESPOSTA (itens 9 a 11).** Vale a mensalidade do primeiro dia do mês. Mudança no meio do mês vale a partir do mês seguinte. Meses futuros usam a mensalidade vigente quando o dia 1º chegar. Sem histórico: mensalidade atual no dia da implantação; meses antigos ficam com ela; sem reconstrução pela auditoria.

**Leitura proposta.** Para a competência de `period_month = M` e o cliente `C`:

1. Corte do mês: o início do dia 1º de `M` em Brasília, `(M::timestamp AT TIME ZONE 'America/Sao_Paulo')` — ver DP-02 abaixo.
2. Valor da época = `monthly_value` da linha de `C` com o maior `valid_from` anterior ao corte.
3. O status continua `paymentStatus(recebido confirmado, valor da época)`, calculado na leitura. Nada é gravado.

Consequências que já decorrem das respostas, sem escolha nova:

- Mudança em 23/12 → `valid_from` em dezembro, depois do corte de dezembro → dezembro lê o valor anterior; janeiro lê o novo (exemplo do item 10).
- Mês futuro: o corte ainda não chegou → lê o valor vigente hoje; se a mensalidade mudar antes do dia 1º, passa a ler o novo. É o "quando esse dia 1º chegar" do item 10.
- Cliente existente na implantação: a linha `'-infinity'` cobre todos os meses até a primeira mudança (item 11).

**RESPOSTA — DP-01, 23/12/2026, não é RAT.** Cliente criado depois do dia 1º: no mês de criação, o status usa a mensalidade atual até esse mês acabar. Se a mensalidade mudar ainda nesse mês, o status desse mês acompanha. A partir do mês seguinte, vale a regra do dia 1º. Plano, seção 3, item 15.

**RESPOSTA — DP-02, 23/12/2026, não é RAT.** Mudança feita durante o próprio dia 1º: o valor novo já vale para aquele mês. Plano, seção 3, item 16.

A função de leitura da seção 7 pode ser finalizada com essas duas respostas. Esta modelagem continua sem se aprovar.

### 2.6 Auditoria

**PROPOSTA.** Gatilho `audit_row_change('client_monthly_value')` e `prevent_truncate` na tabela nova. Cada linha nasce com um `ROW_CHANGE` `CREATE`.

| Ação | Trilha |
|---|---|
| Mudança da mensalidade por `save_client` | `UPDATE` em `client` (como hoje) e `CREATE` em `client_monthly_value`, mesma transação, mesmo motivo opcional (RAT-D021) e mesma correlação |
| Cliente novo | `CREATE` em `client` (como hoje) e `CREATE` em `client_monthly_value` |
| Carga inicial (migration) | Um `CREATE` em `client_monthly_value` por cliente, com contexto definido na migration: `set_audit_context('Carga inicial da mensalidade da época', 'SCRIPT', null, 'migration')` antes do `INSERT`, para não sair como `DIRECT` sem rótulo |

Não há `EVENT` novo. O rótulo de status não é auditado, porque não é gravado.

### 2.7 Carga inicial

**RESPOSTA (item 11).** Mensalidade atual no dia em que a mudança entrar; meses antigos ficam com ela; sem reconstrução pela trilha.

**PROPOSTA.**

- Na migration, depois de criar a tabela e a auditoria e **antes** de criar a guarda de inserção e o gatilho de `clients`: uma linha por cliente existente, `monthly_value = default_monthly_value`, `valid_from = '-infinity'`. Ativos e inativos: o quadro lista os dois.
- Recomendação para teste: colocar esse `INSERT` numa função `private` só do dono (sem `GRANT`), idempotente (insere só para cliente sem nenhuma linha), chamada pela migration. Assim o pgTAP consegue exercitar a carga em banco local.
- **Não** ler `audit_logs`. **Não** inventar valor por mês.
- "Dia da implantação" é o dia em que a migration roda em cada banco. No banco hospedado, quando for aplicada (fora deste pedido), a carga usa o valor daquele dia.

**Efeito no ambiente local.** O `db reset` roda as migrations com o banco vazio e o seed **depois**. A carga inicial não encontra cliente; os clientes do seed nascem pelo gatilho com `valid_from` do momento do seed. Os meses anteriores, para eles, caem em DP-01. Isso não é defeito do modelo; é o mesmo caso de qualquer cliente novo.

---

## 3. Mudança 3 — mês curto

**RESPOSTA (item 4).** Dia que não cabe no mês vira o último dia daquele mês.

**Muda só o cálculo. Nenhuma coluna muda.**

- `clients.due_day` continua `smallint`, nulo ou 1–31; o `CHECK clients_due_day_range` fica igual; o valor gravado não é alterado; sem backfill.
- Não se cria `due_on` por competência nem tabela de cliente por mês.
- Data calculada = dia `least(due_day, último dia de M)` do mês `M`. Dia nulo → sem data.
- Único ajuste no banco: o comentário da coluna `clients.due_day`, que hoje diz "não mede atraso" e não fala do mês curto. Proposta de texto: "Dia de vencimento, 1 a 31, ou nulo quando o Administrador ainda não informou. Quando o dia não existe no mês, a data é o último dia do mês. O valor gravado não muda." Vai na migration da mudança 4 (seção 8), como o plano propõe.

---

## 4. Mudança 2 — aviso de atraso

**RESPOSTA (itens 3, 12 e 13).** Data passou e o pagamento não está liquidado → atrasado. No próprio dia ainda não. Cliente inativo não mostra. Não impede lançamento.

**Nenhum dado novo é indispensável.** Tudo o que o cálculo usa já existe ou é calculado:

| Entrada | De onde vem |
|---|---|
| Status do mês | `paymentStatus` com a mensalidade da época (mudança 1) e os recebimentos `CONFIRMED` |
| Data de vencimento | `due_day` com a regra do mês curto (mudança 3) |
| Hoje | Data civil de `America/Sao_Paulo` no momento da leitura |
| Cliente ativo | `clients.active` |

Atrasado = cliente ativo **e** data de vencimento existe **e** status é Pendente ou Parcial **e** hoje é **posterior** à data de vencimento.

- Sem coluna `overdue`, `days_late`, status de atraso, multa ou juros.
- `confirm_receipt` não muda.
- `clients.active` é o estado **atual** do cliente. Não existe histórico de ativo/inativo e esta modelagem não cria: um cliente inativo hoje não mostra atraso em nenhum mês; se for reativado, os meses passados não liquidados voltam a mostrar. É a leitura literal do item 13 com o dado que existe; se o responsável quiser outro efeito, isso exigiria dado novo e nova modelagem.

---

## 5. Leitura comparada: quem lê, quem grava

| Objeto | Lê | Grava |
|---|---|---|
| `client_monthly_values` (novo) | `can_read_business()`: Administrador, Operador, Visualizador e Sócio | Só o gatilho de `clients`, que pela aplicação só dispara dentro de `save_client` (Administrador). Ninguém grava direto |
| `clients.due_day` | Como hoje (`can_read_business()`; com a mudança 4, também o Sócio) | Como hoje: só Administrador, por `save_client` |
| Atraso | Calculado; não há objeto | — |
| Demais tabelas | Seção 6 | Sem mudança |

---

## 6. Mudança 4 — Sócio com a leitura do Visualizador

**RESPOSTA (itens 5 e 14).** O Sócio vê o mesmo que o Visualizador, só leitura, inclusive os outros sócios, e inclusive se o cadastro do sócio estiver inativo e o login ativo.

### 6.1 Alteração

**PROPOSTA.** Redefinir `private.can_read_business()`:

- de `has_role(ADMINISTRATOR, OPERATOR, VIEWER)`
- para `has_role(ADMINISTRATOR, OPERATOR, VIEWER, PARTNER)`.

Mesma assinatura, `language sql stable security definer set search_path = ''`. `create or replace` preserva os `GRANT`; reaplicar `REVOKE ... FROM public` e `GRANT EXECUTE ... TO authenticated` de forma explícita. Atualizar o comentário "PARTNER fora até P-02b".

- **Não** usar `current_partner_id()` nem olhar `partners.active` (resposta 14). `has_role` já exige o perfil ativo: Sócio com **login** inativo continua sem nada.
- `current_partner_id()` fica como está; nenhuma política passa a usá-la.
- `is_admin()`, `can_operate()`, `require_admin()`, `require_operate()`, as políticas de escrita e os `GRANT` de escrita **não mudam**.
- Nenhuma tabela, coluna ou política nova. O Visualizador não ganha nada: a função só acrescenta o papel `PARTNER`.

### 6.2 Efeito em cada objeto

| Objeto | Regra | Sócio depois |
|---|---|---|
| `partners`, `clients`, `client_partners` | `can_read_business()` | lê todos, ativos e inativos |
| `client_aliases` | `can_operate()` ou (`active` e `can_read_business()`) | só os ativos, como o Visualizador |
| `competencies`, `receipts`, `receipt_allocations`, `reversal_obligations` | `can_read_business()` | lê (inclusive os ids de recebedor, sem o nome) |
| `client_monthly_values` (mudança 1) | `can_read_business()` | lê |
| `proof_files` e `storage.objects` do bucket `proofs` (leitura) | `can_read_business()` e `proof_readable` | lê |
| `public.search_clients` | `SECURITY INVOKER`, segue o RLS | devolve linhas |
| `private.ensure_competencies` | exige `can_read_business()` | executa: insere só o horizonte, origem `SYSTEM`, ator = o Sócio |
| `receivers`, `receiver_identifiers`, `partner_aliases`, `audit_logs` | `can_operate()` | continua sem ler |
| `public.search_aliases` | vazio sem `can_operate()` | continua vazio |
| `profiles` | a própria linha ou `is_admin()` | só a própria, como hoje |
| Inserção e atualização em `proof_files` e no bucket | `can_operate()` | continua recusado |
| Toda RPC de escrita | `require_admin()` / `require_operate()` | continua recusado |

**Observação já feita no plano e mantida:** igualar ao Visualizador inclui comprovantes e o documento completo dos clientes (RAT-D023, leitura sem máscara).

### 6.3 Auditoria

Nenhuma escrita nova. A única escrita que o Sócio passa a disparar é `ensure_competencies`, já auditada (`CREATE` em `competency`, origem `SYSTEM`, `actor_role = PARTNER`).

---

## 7. Consultas críticas

Todas sob o RLS de quem chama.

**Mensalidade da época de uma competência (mudança 1).** **PROPOSTA:** leitura `public.monthly_values_for_period(p_period_month date) returns table (client_id uuid, monthly_value text)`, `SECURITY INVOKER`, `STABLE`, `search_path = ''`, `GRANT EXECUTE` só a `authenticated`. Valor em texto (nunca número JSON). Corpo: para cada cliente, a linha de maior `valid_from` anterior ao corte de `p_period_month`, usando o índice único `(client_id, valid_from)`.

- Vantagem: o corte em `America/Sao_Paulo` fica num lugar só, e o `'-infinity'` não chega à aplicação (o PostgREST o devolveria como texto `"-infinity"`, que `Date` não lê).
- O corte (DP-02) e o caso sem valor (DP-01) **ficam em aberto** no corpo até a resposta.
- Alternativa aceitável: a aplicação ler as linhas e aplicar a regra; nesse caso precisa tratar `"-infinity"` e o fuso explicitamente.

**Data de vencimento (mudança 3).** `make_date(ano(M), mês(M), least(due_day, extract(day from (M + interval '1 month' - interval '1 day'))))`; nulo se `due_day` nulo. Na aplicação, a mesma regra em `dueDateInMonth`.

**Atraso (mudança 2).** Seção 4. Sem consulta nova ao banco.

**Conferência de integridade do histórico.** Para todo cliente: existe linha, e o `monthly_value` da linha de maior `valid_from` = `clients.default_monthly_value`. Serve para o pgTAP e para conferir a carga.

---

## 8. O que a migration local precisará fazer

Descrição apenas. Nenhum arquivo é criado nesta etapa. Aplicação só no Postgres local, em passo de implementação autorizado.

Ordem, depois de `20261223000100_deferred_trigger_definer.sql` (a mesma ordem precisa ser mantida no banco hospedado quando houver autorização):

**Arquivo A — leitura do Sócio e comentário do mês curto** (ex.: `20261223000200_partner_read.sql`, nome sem código de feature)

1. `create or replace function private.can_read_business()` com `PARTNER` na lista; comentário novo.
2. Reaplicar `REVOKE EXECUTE ... FROM public` e `GRANT EXECUTE ... TO authenticated`.
3. `comment on column public.clients.due_day` com o texto da seção 3.

**Arquivo B — mensalidade da época** (ex.: `20261223000300_client_monthly_values.sql`)

1. `create table public.client_monthly_values` com as colunas, FK e `CHECK` da seção 2.1; índice único `(client_id, valid_from)`.
2. Gatilhos de auditoria (`audit_row_change('client_monthly_value')`), `prevent_mutation` em `UPDATE`/`DELETE` e `prevent_truncate`.
3. RLS ligado; política `SELECT` com `can_read_business()`; `REVOKE ALL ... FROM public, anon, authenticated, service_role`; `GRANT SELECT ... TO authenticated`.
4. Contexto de auditoria da carga (seção 2.6) e carga inicial (seção 2.7).
5. Guarda `BEFORE INSERT` (MV-04, MV-05, MV-06).
6. Função e gatilho `AFTER INSERT OR UPDATE OF default_monthly_value` em `clients` (seção 2.3). Sem `DEFERRABLE`, sem `SECURITY DEFINER`.
7. `public.monthly_values_for_period` — **só depois** de DP-01 e DP-02 respondidas.
8. `REVOKE EXECUTE ... FROM public` em todas as funções novas; `GRANT EXECUTE` a `authenticated` só na leitura pública.

Depois: regenerar `src/types/database.types.ts`.

### Compatibilidade

Nenhuma coluna existente muda de tipo ou valor. `save_client`, `search_clients`, `set_client_active` e as RPCs de recebimento não mudam de assinatura. A carga não apaga nem reescreve nada.

### Validação (pgTAP, banco local limpo, nomes fictícios — RAT-D019)

- `01_catalog`: tabela nova na lista e no total de tabelas auditadas (13 → 14); funções novas nas listas fechadas; continua sem coluna de percentual, de status ou de `organization_id`.
- Mudança 1: cliente novo gera uma linha; mudar o valor gera outra; salvar sem mudar o valor não gera; `set_client_active` não gera; `INSERT` direto é recusado (sem GUC; com `'-infinity'`); `UPDATE`/`DELETE`/`TRUNCATE` recusados; carga inicial idempotente; MV-08 vale para todos os clientes; auditoria com motivo e correlação do `save_client`; a leitura com sessão em UTC num instante que já é o dia seguinte em UTC e ainda é o dia anterior em Brasília; o exemplo do item 10 (R$ 1.000 em 1º/12, R$ 1.200 em 23/12 → dezembro 1.000, janeiro 1.200). Casos de DP-01 e DP-02 só depois das respostas.
- Mudança 4: em `02`, `06`, `10` e `13`, trocar "Sócio sem linhas" por "Sócio lê o mesmo que o Visualizador"; Sócio com cadastro de sócio inativo e login ativo lê o mesmo; Sócio com login inativo não lê nada; Sócio continua sem `receivers`, `receiver_identifiers`, `partner_aliases`, `audit_logs` e com `search_aliases` vazio; toda escrita do Sócio recusada; asserções do Visualizador sem mudança.

### Rollback (só local; nada foi aplicado no hospedado)

- Arquivo B: remover o gatilho e a função de `clients`, a leitura pública, a guarda, e `DROP TABLE public.client_monthly_values`. Só perde o histórico criado por esta mudança; `clients` não é tocada.
- Arquivo A: `create or replace` de `can_read_business()` com a definição anterior e o comentário anterior de `due_day`.
- Alternativa: reverter o código e recriar o banco local.

---

## 9. Riscos de dados

| Risco | Severidade | Contenção |
|---|---|---|
| Implementar a leitura com uma resposta escolhida pelo time para DP-01 ou DP-02 | Alta | Seção 2.5; a função de leitura fica de fora até a resposta |
| Histórico divergir do valor atual (seed, SQL direto) | Média | Gatilho em `clients` em vez de código só no `save_client`; MV-06; conferência MV-08 |
| Corte do mês pelo fuso da sessão | Média | Expressão fixa `America/Sao_Paulo`; teste com sessão em UTC |
| `'-infinity'` chegar à aplicação e quebrar a leitura de data | Baixa | Função de leitura devolve só o valor; tipos regenerados |
| Carga inicial no hospedado rodar em dia diferente do esperado | Média | É o "dia em que a mudança entrar" (item 11); registrar a data da aplicação no relatório da publicação |
| Sócio ler algo além do Visualizador | Alta | Mesma função para os dois; matriz pgTAP lado a lado |
| Sócio ganhar escrita | Alta | Nenhuma função de escrita muda; pgTAP de recusa |
| Gatilho novo repetir SEG-RV-01 | Média | Sem `DEFERRABLE`, sem `SECURITY DEFINER` |
| Concorrência entre duas mudanças da mensalidade | Baixa | `save_client` trava o cliente; único `(client_id, valid_from)` |
| Volume | Baixa | Uma linha por mudança de mensalidade; índice único cobre a busca |

Sem perda de dado já gravado: só uma tabela nova, um gatilho novo, um comentário e a redefinição de uma função de leitura.

---

## 10. O que fica de fora

- QA-02 (resposta 1), SEG-CR-01 e SEG-RV-01 (resposta 6). Nenhuma das mudanças escreve em `competencies` nem toca nas três funções adiadas.
- Coluna de status, de atraso, multa, juros, notificação, bloqueio de lançamento.
- Mês por cliente gravado (`due_on`), alteração do `due_day` gravado.
- Reconstrução de mensalidades antigas pela auditoria (resposta 11).
- Histórico de ativo/inativo do cliente.
- Visão própria do Sócio ("só os meus clientes") e qualquer escrita do Sócio.
- Ampliação do Visualizador.
- Mudança em `save_client`, `confirm_receipt`, `record_division`, `mark_receipt_reversed` e nas funções adiadas.
- Telas (fica com `design-ui-ux`), código de aplicação, criação de arquivo de migration, aplicação no hospedado, publicação, commit, Brain e o plano `10`.

---

## 11. Handoff ao desenvolvedor e gate

### Checklist (para quando a implementação for autorizada)

- [ ] Arquivo A: `can_read_business()` com `PARTNER`, sem olhar `partners.active`; comentários de `can_read_business()` e de `clients.due_day`.
- [ ] Arquivo B: `client_monthly_values` (seção 2.1), invariantes MV-01 a MV-09, auditoria, RLS de leitura, sem escrita para `authenticated`/`anon`/`service_role`.
- [ ] Carga inicial `'-infinity'` com o valor atual, auditada com contexto de script, sem ler a auditoria.
- [ ] Gatilho em `clients` comum, sem `DEFERRABLE` e sem `SECURITY DEFINER`; `save_client` sem mudança.
- [ ] `public.monthly_values_for_period` **só depois** de DP-01 e DP-02.
- [ ] Mês curto e atraso só no cálculo; nenhuma coluna nova.
- [ ] Testes pgTAP da seção 8; tipos regenerados.
- [ ] Nada no hospedado. Nada publicado.

### Gate

**Não aprovado por esta modelagem.** A aprovação é do responsável, com parecer de segurança antes da implementação da mudança 4 e do gatilho da mudança 1.

- Mudanças 2, 3 e 4: sem dado persistente em aberto. A mudança 2 não exige dado novo; a 3 não muda coluna; a 4 redefine uma função.
- Mudança 1: a estrutura (tabela, gatilho, carga, RLS, auditoria) não depende das pendências. A **regra de leitura** tem duas DECISÕES PENDENTES (DP-01 e DP-02, seção 2.5); a função de leitura e os critérios de aceite desses casos ficam parados até a resposta.

Pontos para a aprovação, sem bloquear: leitura do histórico pelo Visualizador e pelo Sócio (seção 2.4); "cliente inativo" lido pelo estado atual (seção 4); carga inicial e seed local caindo em DP-01 (seção 2.7).
