# Modelagem de dados — competência, recebimento e divisão gravada

| Campo | Valor |
|---|---|
| Agente | `modelagem-dados` |
| Data | 16/12/2026 |
| Entrada | `docs/diagnostico/03-plano-execucao.md` (seções 4, 5, 6 e 11), aprovado para esta modelagem em 16/12/2026; schema ativo em `supabase/migrations/`; `brain-mensalidades-rateio/11-Decisoes.md` só para não contradizer RAT vigente |
| Saída | Este arquivo. Não contém migration, não aplica banco hospedado e não altera o Brain, o plano de execução nem plano de feature já aprovado |
| Gate | Seção 9 |

## Como ler

- **FATO** — o que o schema ativo, o teste de catálogo, o domínio ou um RAT já mostra.
- **RESPOSTA DO RESPONSÁVEL** — texto de 16/12/2026 que o plano de execução manda obedecer. Ainda não é RAT. Esta modelagem não o promove a RAT.
- **PROPOSTA** — escolha técnica deste arquivo. Vale para o desenvolvedor porque o plano de execução foi aprovado para a modelagem. Não é RAT.
- **DECISÃO PENDENTE** — o modelo para no limite. Não escolhe o efeito.

O plano de execução manda. Onde o texto literal de um RAT antigo fala em percentual e o plano, com a RAT-D015, manda valor em dinheiro sem coluna de percentual, a modelagem segue o plano e não edita o RAT.

Empresa única: nenhuma tabela nova tem `organization_id` (RAT-D010). Dinheiro é `numeric(14,2)` ou centavos inteiros no cálculo. Não há coluna `float`, `real` nem `double precision`.

---

## 1. Diagnóstico do modelo atual

### 1.1 O que o banco ativo já garante

**FATO.** As migrations ativas terminam em `supabase/migrations/20261125000400_cad_client_rpcs.sql`. Não há tabela de competência, recebimento, alocação, obrigação, compensação ou liquidação.

**FATO.** `private.is_admin()` é o Administrador ativo. `private.can_operate()` é Administrador ou Operador ativos. `private.can_read_business()` é Administrador, Operador ou Visualizador ativos. O papel `PARTNER` não passa em nenhuma das três (`supabase/migrations/20261023000300_access.sql`). `anon` não tem privilégio nas tabelas de `public`.

**FATO.** A escrita de cadastro é função `SECURITY DEFINER` em `private`, com `private.require_admin()` na primeira barreira, `private.set_audit_context` (motivo opcional, RAT-D021) e RLS sem política de escrita para `authenticated`. O invólucro em `public` é `SECURITY INVOKER`. Nenhuma função `SECURITY DEFINER` fica em `public`.

**FATO.** `private.to_money(text)` devolve `numeric(14,2)`, recusa mais de duas casas e recusa negativo. Aceita zero. `private.assert_version(timestamptz, timestamptz)` compara `updated_at` com microssegundos. `private.prevent_mutation()` e `private.prevent_truncate()` bloqueiam UPDATE, DELETE e TRUNCATE.

**FATO.** `public.clients.default_monthly_value numeric(14,2)` é maior que zero. `public.client_partners` guarda o par cliente–sócio, sem percentual, peso ou vigência, com unicidade `(client_id, partner_id)`. Cliente ativo exige ao menos uma indicação ativa. `public.receivers.partner_id` não muda depois de gravado (RAT-D023). Inativar o sócio inativa os recebedores dele na mesma função. Não existe coluna de vencimento.

**FATO.** Leitura hoje:

| Tabela | Quem lê |
|---|---|
| `partners`, `clients`, `client_partners` | `can_read_business()` — Administrador, Operador e Visualizador |
| `client_aliases` | Administrador lê todas; Operador e Visualizador leem só as ativas |
| `partner_aliases`, `receivers`, `receiver_identifiers` | só `is_admin()` |
| `audit_logs` | só `is_admin()` (`audit_logs_select_admin`) |
| `proof_files` e objetos do bucket `proofs` | `can_read_business()` |
| `profiles` | a própria linha, ou o Administrador |

O teste `supabase/tests/database/02_roles_matrix.test.sql` afirma que o Operador não lê a auditoria. O teste `10_cad_roles_matrix.test.sql` afirma que o Operador lê zero linhas de apelido de sócio, recebedor e identificador.

**FATO.** A trilha `audit_logs` é append-only. Toda tabela auditada tem `id uuid` e trigger `private.audit_row_change`. UPDATE sem mudança de coluna (fora `updated_at`) não gera linha. Origem sai do GUC `app.audit_source`; sem GUC, usuário autenticado vira `UI`.

**FATO.** `src/domain/shared/equal-split.ts` — `splitEqually` — divide centavos inteiros em 1/n. A soma é o total. As parcelas diferem no máximo 1 centavo. Com pesos iguais, os `total mod n` centavos vão para as primeiras chaves na ordem de `tieBreakOrder` (`src/domain/shared/apportion.ts`): FNV-1a 32 bits de `chave + ':' + sócio`, hash menor primeiro; hash igual desempata por `localeCompare`. Para o texto ASCII de um uuid, essa comparação é a ordem dos códigos do texto. O resultado não depende da ordem de entrada. `equalDisplayPercentages` é só exibição e não é gravado. Hoje só os testes chamam `splitEqually`.

**FATO.** O relógio de tela formata instante em `America/Sao_Paulo` (`src/lib/format-date.ts`). Isso não escolhe o mês da competência. Não há corte de mês civil no banco.

**FATO.** `supabase/tests/database/01_catalog.test.sql` recusa, como resíduo de 07/10, as tabelas `competencies`, `receipts` e `receipt_allocations`, e os enums `competency_status` e `distribution_source`. Também recusa coluna de percentual e coluna `organization_id`. O legado em `docs/legado/07-10/` não entra no `db reset`. Lá, `receipt_allocations` tem percentual, `indicator_id` e `distribution_source`; `receipts` aponta para empresa e indicador. Isso não é o modelo desta fronteira.

**FATO.** RAT-D006 diz que cada recebimento salvará o percentual aplicado em `receipt_allocations`, e que mudança posterior não reescreve o histórico. RAT-D015, posterior, revoga percentual armazenado: a divisão é sempre 1/n entre os sócios indicados. O plano de execução manda a mesma tabela, com sócio e valor em dinheiro, sem coluna de percentual e sem coluna de ajuste.

**FATO.** O Brain `09` nomeia Aberta, Em conferência, Apurada e Liquidada, e descreve reabertura. Nada disso está no código. O plano não opera conferência, liquidação nem reabertura.

### 1.2 O que esta fronteira ainda não tem

**FATO.** Não há mês civil, horizonte, recebimento, divisão gravada, marca Estornado nem obrigação de reembolso. Não há teto do recebimento pela mensalidade, nem chave única de cliente por competência — porque essas tabelas não existem.

### 1.3 Fragilidades que o modelo evita

| ID | Fragilidade | Tratamento |
|---|---|---|
| F-01 | `now()::date` ou `current_date` usam o fuso da sessão. No banco em UTC, a virada do dia em Brasília cai no mês errado | O corte usa só `timestamptz AT TIME ZONE 'America/Sao_Paulo'`. Proibido `now()::date` e `current_date` para o horizonte |
| F-02 | Prévia gravada viraria histórico antes do ato e contradiria a resposta de 16/12/2026 | A confirmação não tem parâmetro de parcela e não insere em `receipt_allocations` |
| F-03 | Estorno depois do ato reescrever a parcela, ou estorno antes criar valor negativo | A parcela é imutável. Antes do ato não nasce obrigação. Não existe recebimento negativo |
| F-04 | Tratar «competência fechada» como gatilho do reembolso e gerar obrigação para recebimento que a apuração deixou de fora | O reembolso olha se já existe parcela gravada, não o carimbo da competência |
| F-05 | Soma das parcelas diferente de `splitEqually`, ou coluna de ajuste à parte | O centavo fica dentro do `amount` da parcela. A soma fecha. Um vetor comum confere SQL e `splitEqually` |
| F-06 | Abrir `SELECT` do Operador e, junto, a escrita de cadastro ou a leitura do Visualizador | Políticas de leitura trocam de `is_admin()` para `can_operate()`. Escrita continua `require_admin()`. Visualizador não entra |
| F-07 | Enum `competency_status` com Liquidada ou Em conferência, copiado do Brain `09` ou do legado | Não há enum de estado da competência. O único sinal é o instante nulo ou preenchido |
| F-08 | Catálogo que ainda trata `competencies`, `receipts` e `receipt_allocations` como resíduo de 07/10 | A implementação atualiza o teste. As colunas não são as do legado |

---

## 2. Modelo proposto

Quatro tabelas novas e uma coluna nova. Não entram tabela de compensação, de liquidação, de percentual, de organização, de evento de estado, de reabertura, nem vínculo de comprovante com recebimento.

### 2.1 `public.competencies` — competência

**PROPOSTA.** Uma linha por mês civil. Nasce pela função da seção 2.6, não por ação humana de abrir.

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `id` | `uuid` | não | PK, `gen_random_uuid()` |
| `period_month` | `date` | não | Primeiro dia do mês civil. Único. Não é data de vencimento nem de pagamento |
| `division_recorded_at` | `timestamptz` | sim | Nulo: aberta, aceita lançamento e o ato. Preenchido: a divisão daquele ato pode ser liquidada numa etapa futura, que não é esta |
| `created_at` | `timestamptz` | não | `now()` na inserção |

Não há `updated_at`, `status`, `opened_by`, `closed_at` nem `organization_id`.

**PROPOSTA.** O estado desta fronteira é só este instante:

- nulo — aberta;
- preenchido — divisão gravada; a competência não aceita outro ato nem recebimento novo.

Não há valor Liquidada nem Em conferência. O texto do Brain `09` continua no Brain e não vira coluna.

**PROPOSTA.** `period_month` obedece `period_month = date_trunc('month', period_month)::date`.

**RESPOSTA DO RESPONSÁVEL.** Ninguém abre competência à mão. O horizonte fica aberto por dois anos à frente. O mês é o mês civil de `America/Sao_Paulo`. O Administrador é quem muda o estado. O ato marca quando a divisão passa a poder ser liquidada depois.

### 2.2 Dia de vencimento — coluna em `public.clients`

**RESPOSTA DO RESPONSÁVEL.** A competência tem data de vencimento por cliente. O Administrador cadastra o dia. Operador e Visualizador não cadastram.

**PROPOSTA.** Coluna nova, sem tabela por competência:

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `due_day` | `smallint` | sim | `null` ou inteiro de 1 a 31 |

`null` significa que o Administrador ainda não informou. A competência, nesse caso, não mostra data.

**PROPOSTA.** Não existe `due_on` gravado em `competencies` nem em tabela de cliente por mês. A data mostrada é calculada na consulta: o `due_day` dentro do `period_month`. Sem hora.

**PROPOSTA.** Só o Administrador grava, pela `save_client` que já existe, com `require_admin()`, `assert_version` e auditoria. O parâmetro novo `p_due_day smallint` não tem default: cada salvamento envia o inteiro ou `null`. `null` deixa o dia sem informar. O dia pode ser trocado ou limpo depois; não há cópia histórica por competência, então a troca não reescreve recebimento nem parcela. `search_clients` passa a devolver `due_day` para o formulário não perder o valor.

**PROPOSTA.** A coluna não bloqueia lançamento, não muda estado da competência e não gera atraso. Não há coluna `overdue`, `days_late` nem status de atraso.

**DECISÃO PENDENTE.** Não foi dito o efeito de a data passar. Também não foi dito o que mostrar se o mês não tem o dia (29, 30 ou 31). O modelo não recusa esses inteiros no cadastro e não grava o último dia do mês no lugar. A consulta da seção 6 devolve a data só quando o calendário aceita o dia; quando não aceita, a data calculada vem nula e `due_day` continua o inteiro gravado. O texto da tela para esse caso não é escolhido aqui.

### 2.3 `public.receipts` — recebimento

**RESPOSTA DO RESPONSÁVEL.** Administrador e Operador lançam. O valor pode ser menor que a mensalidade. O mesmo cliente pode ter mais de um recebimento na mesma competência. A data cai no mês civil de Brasília. Estorno do dinheiro é fora do sistema; no sistema a marca é registro, sem lançamento compensatório.

**PROPOSTA.** Enum `public.receipt_state` com exatamente `CONFIRMED` e `REVERSED`. Não reutiliza o enum do legado (`RECEIVED`, `PROCESSING` e os demais). Na interface: Confirmado e Estornado.

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `id` | `uuid` | não | PK |
| `competency_id` | `uuid` | não | FK `competencies(id)` `ON DELETE RESTRICT` |
| `client_id` | `uuid` | não | FK `clients(id)` `ON DELETE RESTRICT` |
| `receiver_id` | `uuid` | não | FK `receivers(id)` `ON DELETE RESTRICT`. É a conta do recebimento |
| `amount` | `numeric(14,2)` | não | Maior que zero |
| `paid_on` | `date` | não | Dia civil, sem hora. O mês é o `period_month` da competência |
| `state` | `receipt_state` | não | Nasce `CONFIRMED`. Só passa a `REVERSED` |
| `created_at` | `timestamptz` | não | |
| `updated_at` | `timestamptz` | não | Versão do `assert_version` na marca Estornado |

Não há `proof_file_id`, Pix, documento, percentual, `organization_id`, valor esperado do mês nem chave de idempotência. Dois recebimentos iguais são duas linhas: a tela confirma uma vez por envio; o banco não deduz o segundo clique, porque dois recebimentos reais podem coincidir. Não há unicidade `(client_id, competency_id)`.

**PROPOSTA.** O valor entra na função como texto e passa por `private.to_money`. Zero é recusado além do que `to_money` faz, porque `to_money` aceita zero. Não há comparação com `default_monthly_value`.

**PROPOSTA.** Na confirmação o servidor recusa cliente inativo, recebedor inativo ou sócio do recebedor inativo. O recebedor não precisa ser um dos sócios indicados no cliente (RAT-D002). Não grava o identificador (Pix ou conta bancária): a conta da obrigação é o recebedor.

### 2.4 `public.receipt_allocations` — divisão gravada

**FATO.** O nome da tabela está na RAT-D006. O plano manda sócio e valor em dinheiro.

**PROPOSTA.**

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `id` | `uuid` | não | PK |
| `receipt_id` | `uuid` | não | FK `receipts(id)` `ON DELETE RESTRICT` |
| `partner_id` | `uuid` | não | FK `partners(id)` `ON DELETE RESTRICT` |
| `amount` | `numeric(14,2)` | não | Parcela em dinheiro, maior ou igual a zero |
| `created_at` | `timestamptz` | não | |

Único `(receipt_id, partner_id)`.

Não há coluna de percentual, de peso, de ajuste, de regra (`allocation_rule`) nem de quantidade de sócios. O `n` é o número de linhas do recebimento.

**PROPOSTA de guarda do centavo, não RAT.** O centavo restante fica dentro de `amount`. Não há linha nem coluna de ajuste. As parcelas são as de `splitEqually` para o valor do recebimento, os sócios com indicação ativa na hora do ato e a chave de desempate `receipt_id::text`. A soma das parcelas é o valor do recebimento. A diferença entre a maior e a menor é no máximo 0,01.

Uma parcela pode ser `0.00` quando o valor em centavos é menor que `n` (o teste de domínio já cobre R$ 0,01 dividido por 3). A linha desse sócio existe, porque o ato grava um valor para cada sócio indicado. Zero aqui é parcela, não recebimento.

**PROPOSTA.** Algoritmo SQL, especialização de pesos iguais, equivalente a `splitEqually` neste uso:

1. Centavos = `(amount * 100)::bigint`. Exato para `numeric(14,2)`. Sem `float`.
2. `base = centavos / n`, `resto = centavos % n`, divisão inteira.
3. Ordenar os sócios pelo FNV-1a 32 bits (offset `2166136261`, primo `16777619`) do texto ASCII `receipt_id::text || ':' || partner_id::text`. Hash menor primeiro. Empate de hash: ordem binária do texto do `partner_id`.
4. Os `resto` primeiros recebem `base + 1` centavos; os outros, `base`.
5. Gravar `centavos::numeric / 100`.

A função interna é `private.split_equally(p_amount numeric, p_partner_keys text[], p_tie_break text)` e não é concedida a `authenticated`. O ato passa `partner_id::text` e `receipt_id::text`. O navegador não envia parcela.

**PROPOSTA.** Antes do ato não existe linha. A prévia não é persistida. Na confirmação, o recibo ainda não tem `id`: a chave de desempate da prévia pode ser provisória e é descartada. Numa consulta posterior, ainda antes do ato, a prévia é recalculada com `splitEqually`, a chave `id` do recebimento e as indicações ativas daquele instante, e precisa ser rotulada como prévia. Se as indicações mudarem até o ato, a divisão gravada usa as indicações da hora do ato.

### 2.5 `public.reversal_obligations` — reembolso do Estornado

**RESPOSTA DO RESPONSÁVEL.** Com a divisão já gravada, a conta que fez o estorno é reembolsada pelos outros sócios no valor da parcela já gravada de cada um. A divisão não é reescrita. O dinheiro continua fora (RAT-D007). Esta fronteira registra a dívida e não confirma o pagamento.

**Leitura do plano, obedecida aqui.** A conta é o recebedor do recebimento. Cada outro sócio da divisão deve a essa conta a própria parcela. O sócio dono da conta não deve a própria parcela a si. Se o sócio da conta não está na divisão, cada sócio da divisão deve a própria parcela, e a soma fecha o valor do recebimento.

**PROPOSTA.** Uma linha por sócio devedor. Não é compensação geral e não é liquidação. Sem `paid_at`, sem status e sem percentual.

| Coluna | Tipo | Nulo | Regra |
|---|---|---|---|
| `id` | `uuid` | não | PK |
| `receipt_id` | `uuid` | não | FK `receipts(id)` `ON DELETE RESTRICT` |
| `debtor_partner_id` | `uuid` | não | FK `partners(id)` `ON DELETE RESTRICT` |
| `creditor_receiver_id` | `uuid` | não | FK `receivers(id)` `ON DELETE RESTRICT`. A conta credora |
| `amount` | `numeric(14,2)` | não | Maior que zero. Igual à parcela já gravada desse sócio |
| `created_at` | `timestamptz` | não | |

Único `(receipt_id, debtor_partner_id)`.

**PROPOSTA.** A linha só nasce se a parcela gravada é maior que zero e o sócio não é o `partner_id` do recebedor. Parcela `0.00` não vira obrigação. Exemplo do plano: R$ 300, três sócios, conta do sócio A, parcelas de R$ 100. Depois da marca, B deve R$ 100 à conta de A e C deve R$ 100 à conta de A. A não deve a si. A soma das obrigações é R$ 200, não o valor do recebimento. Se A não está na divisão, a soma das obrigações é o valor do recebimento.

**PROPOSTA.** Marca antes do ato: o recebimento vai a `REVERSED`, continua na lista, não nasce outra linha de recebimento, não nasce valor negativo e não nasce obrigação.

**PROPOSTA.** Marca depois do ato: as parcelas permanecem. Nascem as obrigações. A soma das parcelas não muda. A marca é única: recebimento já `REVERSED` não gera segunda obrigação.

**PROPOSTA.** O ramo é «existe parcela gravada?», não «a competência já tem `division_recorded_at`?». Recebimento estornado antes do ato continua sem parcela quando a competência depois recebe o ato, e continua sem obrigação.

### 2.6 Funções

Padrão já usado no cadastro: implementação `SECURITY DEFINER` em `private` com `search_path` vazio e checagem de papel na entrada; invólucro `SECURITY INVOKER` em `public`, uma chamada, mesma assinatura. `authenticated` executa os dois. `anon` não executa. Sem política de INSERT, UPDATE ou DELETE para `authenticated`.

| Função | Quem passa | Efeito |
|---|---|---|
| `private.require_operate()` | as funções abaixo | Recusa quem não é `can_operate()`. Mesmo desenho de `require_admin()`, sem `GRANT` direto a `authenticated` |
| `ensure_competencies()` | `can_read_business()` | Seção 2.6.1. Devolve a quantidade de meses inseridos |
| `confirm_receipt(competency_id, client_id, receiver_id, amount text, paid_on, reason, correlation_id)` | `can_operate()` | Grava recebimento `CONFIRMED`. Não recebe parcela |
| `mark_receipt_reversed(receipt_id, expected_updated_at, reason, correlation_id)` | `can_operate()` | Marca única. Pode criar obrigações. Não altera parcela |
| `record_division(competency_id, reason, correlation_id)` | `is_admin()` | O ato. Devolve o `division_recorded_at` gravado |

Motivo e correlação seguem `set_audit_context`: vazio vira ausência de motivo; a ação não é bloqueada sem ele (RAT-D021).

#### 2.6.1 `ensure_competencies`

**PROPOSTA.** Idempotente. O «hoje» é `(clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date`. O primeiro mês é o dia 1 desse mês civil. O último é esse dia 1 mais 24 meses. Os dois extremos entram. Exemplo: em dezembro de 2026, de 2026-12-01 a 2028-12-01.

Insere os meses que faltam com `ON CONFLICT (period_month) DO NOTHING`. Não atualiza linha existente, não reabre competência com divisão gravada e não apaga mês passado. Mês anterior ao corrente não é criado por esta função. Mês além do horizonte também não.

Roda ao abrir a lista e, de novo, dentro de `confirm_receipt`, antes de validar a data. Chamada que não insere não grava auditoria. Cada mês inserido gera uma linha `ROW_CHANGE` / `CREATE`, entidade `competency`, origem `SYSTEM`. O motivo do lançamento que porventura esteja na mesma transação não entra nessa linha: a função guarda os GUCs, limpa o motivo durante o insert e restaura em seguida, no mesmo espírito de `private.handle_new_user`. O ator continua `auth.uid()` quando a chamada vem da aplicação.

Visualizador pode chamar, porque a lista de competências é dele. Isso só completa o horizonte. Não lança, não marca e não apura. Sócio, sem papel, inativo e `anon` são recusados e não inserem.

#### 2.6.2 `confirm_receipt`

**PROPOSTA.** Ordem: `require_operate()`; contexto de auditoria; `ensure_competencies()`; `SELECT … FOR UPDATE` da competência; recusa se não existe ou se `division_recorded_at` já está preenchido; `to_money` e recusa de zero; `FOR SHARE` do cliente, do recebedor e do sócio do recebedor; recusa inativo; recusa `paid_on` cujo `date_trunc('month', paid_on)` não é o `period_month`; insere `CONFIRMED`.

A data é `date`. A comparação de mês não usa fuso: um `date` não tem hora. Data em mês sem competência — passado, ou além do horizonte — é recusada. A função não cria esse mês.

Não há parâmetro de parcelas. Qualquer valor que o navegador tenha mostrado é ignorado porque nem chega à função.

#### 2.6.3 `record_division`

**PROPOSTA.** Ordem, numa transação só:

1. `require_admin()`.
2. Contexto de auditoria com o motivo informado, origem `UI`.
3. `FOR UPDATE` da competência. Se não existe, recusa. Se `division_recorded_at` já está preenchido, recusa e não grava nada.
4. `FOR UPDATE` dos recebimentos dessa competência com estado `CONFIRMED`, ordenados por `id`. Estornados ficam de fora. Recebimento que já tivesse parcela ficaria de fora; nesta fronteira o segundo ato nem chega a esse ponto.
5. `FOR SHARE` dos clientes desses recebimentos, ordenados por `id`, para serializar com a troca de indicação (`client_partners_prepare` já trava o cliente).
6. Se algum recebimento do conjunto não tem indicação ativa, a função recusa e a transação inteira desfaz. Não inventa sócio. Cliente inativo com indicação ainda ativa não é, por si, motivo de recusa: o critério do ato é a indicação ativa.
7. Para cada recebimento, calcula `split_equally` e insere uma linha por sócio, inclusive `0.00`. O GUC local `app.recording_division` fica ligado só nesse trecho. Insert sem esse GUC é recusado.
8. Preenche `division_recorded_at` com `clock_timestamp()`.
9. `private.audit_event('competency', id, 'RECORD_DIVISION', …)` com o instante e a lista dos recebimentos incluídos.

O conjunto pode ser vazio: não há recebimento confirmado em aberto. **PROPOSTA.** O ato mesmo assim grava o instante e a competência deixa de aceitar lançamento e segundo ato. Não é inventado um mínimo de recebimentos; o plano não exige conjunto não vazio.

O navegador não envia os valores. A restrição diferida recusa o commit se a soma não fechar.

Trocar sócios do cliente depois não altera parcela nem obrigação: essas tabelas não aceitam UPDATE.

#### 2.6.4 `mark_receipt_reversed`

**PROPOSTA.** Ordem:

1. `require_operate()`.
2. Contexto de auditoria.
3. `FOR UPDATE` do recebimento.
4. `assert_version`.
5. Se já está `REVERSED`, recusa com hint `ALREADY_REVERSED` e não insere obrigação.
6. Se não há parcela: só muda o estado para `REVERSED`.
7. Se há parcela: muda o estado e insere as obrigações da seção 2.5. Não dá `UPDATE` em `receipt_allocations`. O GUC local `app.recording_reversal` cobre só esse insert.

A competência não é reaberta. O instante `division_recorded_at` não muda.

### 2.7 Papéis e RLS

**RESPOSTA DO RESPONSÁVEL.** Administrador e Operador lançam e marcam Estornado. Só o Administrador executa o ato e grava o dia. O Operador lê o que o Administrador lê em cadastro, recebedor, identificador, apelido e auditoria, e não grava essas tabelas. O Visualizador não ganha essa leitura. O Sócio continua sem dado de negócio.

**PROPOSTA.** Leitura das quatro tabelas novas: política `SELECT` para `authenticated` com `can_read_business()`. Entram Administrador, Operador e Visualizador. Sócio, sem papel e inativo recebem zero linhas. `GRANT SELECT` só. Sem `GRANT` de escrita. Sem política de escrita.

**PROPOSTA.** Alargar só o `SELECT` que hoje é do Administrador:

| Política atual | Novo `USING` | Quem passa a ler | Quem continua de fora |
|---|---|---|---|
| `partner_aliases_select_admin` | `can_operate()` | Operador, inclusive inativos | Visualizador e Sócio |
| `receivers_select_admin` | `can_operate()` | Operador, inclusive inativos | Visualizador e Sócio |
| `receiver_identifiers_select_admin` | `can_operate()` | Operador: Pix, conta e variação de nome, ativos e inativos | Visualizador e Sócio |
| `audit_logs_select_admin` | `can_operate()` | Operador | Visualizador e Sócio |
| `client_aliases_select_business` | `can_operate()` ou (`active` e `can_read_business()`) | Operador lê também as inativas | Visualizador segue só as ativas |

**FATO, sem mudança.** `partners`, `clients` e `client_partners` já são `can_read_business()`. O Visualizador continua lendo cliente, indicação e nome de sócio. `proof_files` e o bucket `proofs` continuam `can_read_business()`: o Visualizador não perde o comprovante, e o Operador já o lia. `profiles` continua «a própria linha ou Administrador»: o Operador não passa a ler papel de outras pessoas. A escrita de todas as tabelas de cadastro continua `require_admin()` / `is_admin()`.

**PROPOSTA.** O seletor do lançamento, na aplicação, oferece cliente ativo e recebedor ativo de sócio ativo. A consulta do Operador, fora do seletor, mostra também inativos, Pix, conta e apelido. Isso é filtro de tela; a política entrega as linhas.

### 2.8 Auditoria

**PROPOSTA.** Triggers `audit_row_change` e `prevent_truncate` nas quatro tabelas novas. Entidades: `competency`, `receipt`, `receipt_allocation`, `reversal_obligation`.

| Ação | Trilha |
|---|---|
| Mês criado pela função | `ROW_CHANGE` `CREATE` em `competency`, origem `SYSTEM`, uma vez. Sem linha se o mês já existia |
| Confirmar recebimento | `ROW_CHANGE` `CREATE` em `receipt`. Motivo no contexto, se houver |
| Marcar Estornado | `ROW_CHANGE` `UPDATE` em `receipt` (`state`). Se houver obrigação, um `CREATE` por linha. Sem recebimento novo |
| Ato | `UPDATE` em `competency` (`division_recorded_at`), um `CREATE` por parcela e um `EVENT` `RECORD_DIVISION` |

Documento, Pix e número de conta não são colunas do recebimento, então não entram na trilha do lançamento. A trilha de cadastro que o Operador passa a ler já pode conter esses dados: é a leitura pedida em 16/12/2026, não uma coluna nova.

Não há tela nova de auditoria.

### 2.9 Cardinalidade

| Relação | Cardinalidade |
|---|---|
| Competência → recebimento | 1 : N |
| Recebimento → cliente | N : 1 |
| Recebimento → recebedor | N : 1 |
| Recebimento → parcela | 1 : N. Zero linhas antes do ato. Depois do ato, uma linha por sócio indicado ativo na hora, para cada recebimento que entrou no conjunto |
| Recebimento → obrigação | 1 : N. Zero linhas se não está estornado, ou se foi estornado sem parcela gravada. Depois da marca com parcela, uma linha por devedor com parcela maior que zero, excluído o dono da conta |
| Cliente → `due_day` | coluna, 0 ou 1 valor. Não é tabela filha |
| Parcela → sócio | N : 1 |
| Obrigação → sócio devedor | N : 1 |
| Obrigação → recebedor credor | N : 1, e é o recebedor do recebimento |

---

## 3. Invariantes

O banco recusa o desvio em trigger ou restrição, não só na aplicação. Hints estáveis para a aplicação mapear; a mensagem pode ser curta, no estilo das funções de cadastro.

| ID | Invariante | Onde |
|---|---|---|
| INV-01 | Um `period_month` por competência, sempre dia 1 | `UNIQUE` e `CHECK` |
| INV-02 | Horizonte só pelo relógio de `America/Sao_Paulo`, do mês corrente ao mesmo mês dois anos à frente, inclusive. Mês passado não nasce dessa função. Conflito não reabre nem audita de novo | `ensure_competencies` |
| INV-03 | `division_recorded_at` só passa de nulo a preenchido, uma vez. `id`, `period_month` e `created_at` não mudam. DELETE e TRUNCATE recusados | `competencies_guard`, `prevent_mutation`, `prevent_truncate` |
| INV-04 | Com o instante preenchido, não há recebimento novo nem segundo ato | guarda do recebimento e `record_division` |
| INV-05 | `due_day` nulo ou entre 1 e 31. Dia 29, 30 e 31 são aceitos. Sem coluna de data por competência | `CHECK` em `clients` |
| INV-06 | Só Administrador grava `due_day` | `save_client` continua em `require_admin()` |
| INV-07 | `amount` do recebimento > 0, `numeric(14,2)`, vindo de texto por `to_money`. Sem teto pela mensalidade | função e `CHECK` |
| INV-08 | `paid_on` cai no `period_month` da competência. Sem competência para aquele mês, a confirmação recusa | guarda |
| INV-09 | Confirmação exige cliente, recebedor e sócio do recebedor ativos | função, com `FOR SHARE` |
| INV-10 | Não há unicidade de cliente por competência | ausência de índice único |
| INV-11 | Estado do recebimento nasce `CONFIRMED` e só vai a `REVERSED`. Valor, data, competência, cliente e recebedor não mudam. DELETE recusado | `receipts_guard` |
| INV-12 | Parcela só nasce no ato: recebimento `CONFIRMED`, GUC `app.recording_division`, um sócio por linha | guarda de insert |
| INV-13 | Parcela não aceita UPDATE nem DELETE | `prevent_mutation` |
| INV-14 | No commit do ato, para cada recebimento incluído: a soma das parcelas é o `amount`, cada parcela é ≥ 0, a maior menos a menor é ≤ 0,01, e os sócios são exatamente as indicações ativas travadas naquela transação | trigger de restrição `DEFERRABLE INITIALLY DEFERRED` |
| INV-15 | Não existe coluna de percentual nem de ajuste | catálogo; o teste de «nenhuma coluna de percentual» permanece verdadeiro |
| INV-16 | Estorno antes da parcela não cria obrigação nem valor negativo | `mark_receipt_reversed` |
| INV-17 | Estorno com parcela não altera `receipt_allocations`. Cria obrigação só para parcela > 0 de sócio diferente do dono do recebedor. `creditor_receiver_id` é o `receiver_id` do recebimento. `amount` da obrigação é o `amount` da parcela | guarda e trigger diferido |
| INV-18 | Soma das obrigações = valor do recebimento menos a parcela do sócio dono da conta; se esse sócio não tem parcela, a soma é o valor do recebimento | trigger diferido |
| INV-19 | Segunda marca não insere obrigação | estado `REVERSED` e único `(receipt_id, debtor_partner_id)` |
| INV-20 | Recebimento `CONFIRMED` não tem obrigação | trigger diferido |
| INV-21 | Obrigação não aceita UPDATE nem DELETE. Sem status de pagamento | `prevent_mutation` e ausência de coluna |
| INV-22 | Insert de obrigação só com o GUC `app.recording_reversal`, ligado pela marca | guarda |
| INV-23 | Papel Sócio não lê as quatro tabelas novas, nem recebedor, identificador, apelido de sócio ou auditoria | RLS |
| INV-24 | Visualizador lê competência, recebimento, parcela e obrigação, e não executa confirmar, marcar nem o ato. Não lê recebedor, identificador, apelido de sócio nem auditoria | RLS e `require_*` nas funções |
| INV-25 | Operador executa confirmar e marcar, não executa o ato e não grava cadastro nem `due_day` | `require_operate` e `require_admin` |
| INV-26 | `anon` sem privilégio. `authenticated` sem escrita direta nas tabelas novas e nas de cadastro | `GRANT` e ausência de política de escrita |

---

## 4. Índices

O horizonte cabe em dezenas de linhas. Índice extra em `competencies`, além da unicidade, não se justifica.

| Índice | Justificativa |
|---|---|
| `UNIQUE competencies (period_month)` | Um mês civil. Idempotência do `ON CONFLICT` |
| `receipts (competency_id, state)` | Lista da competência e conjunto do ato |
| `receipts (client_id, competency_id)` | Mais de um recebimento do mesmo cliente. Não é único |
| `receipts (receiver_id)` | Conta do recebimento na hora da marca |
| `UNIQUE receipt_allocations (receipt_id, partner_id)` | Uma parcela por sócio. O prefixo `receipt_id` cobre a leitura da divisão |
| `UNIQUE reversal_obligations (receipt_id, debtor_partner_id)` | Uma obrigação por devedor no recebimento. Marca única no par |
| `reversal_obligations (creditor_receiver_id)` | Quem deve a esta conta |
| `reversal_obligations (debtor_partner_id)` | O que este sócio deve |

Sem índice em `clients.due_day`: não é chave de busca. Sem índice único que impeça o segundo recebimento.

---

## 5. Plano de migration

Descrição apenas. O arquivo SQL não é escrito nesta etapa e não é aplicado no Supabase hospedado.

**PROPOSTA.** Dois arquivos, nesta ordem, depois de `20261125000400_cad_client_rpcs.sql`:

1. `supabase/migrations/20261216000100_competencies_receipts.sql` — enum, tabelas, coluna `due_day`, guardas, RLS de leitura das tabelas novas, `GRANT SELECT`, funções, substituição de `save_client` / `search_clients`.
2. `supabase/migrations/20261216000200_operator_read.sql` — troca das políticas de `SELECT` da seção 2.7. A escrita não muda.

Nomes sem código de feature.

### Ordem interna do primeiro arquivo

1. `CREATE TYPE public.receipt_state`.
2. `CREATE TABLE` na ordem `competencies`, `receipts`, `receipt_allocations`, `reversal_obligations`, com FKs `ON DELETE RESTRICT`.
3. `ALTER TABLE public.clients ADD COLUMN due_day smallint` e o `CHECK`. Sem `UPDATE` de backfill: as linhas atuais ficam com `due_day` nulo.
4. Funções de guarda e triggers: `set_updated_at` só em `receipts`; auditoria; `prevent_mutation` onde a seção 3 manda; `prevent_truncate` nas quatro.
5. `ENABLE ROW LEVEL SECURITY` e política de `SELECT`. Sem política de escrita.
6. `GRANT SELECT` a `authenticated`. Sem `INSERT`/`UPDATE`/`DELETE`/`TRUNCATE`. `anon` permanece sem privilégio. Não conceder escrita nova a `service_role`.
7. Funções `private` e invólucros `public`. `REVOKE EXECUTE FROM public` em todas. `GRANT EXECUTE` a `authenticated` só nos invólucros e nas implementações que o invólucro chama. `require_operate`, guardas, `split_equally` e asserts diferidos ficam sem esse `GRANT`, como `require_admin`.
8. Trocar `save_client` (privada e pública) e `search_clients` por `DROP` da assinatura antiga e `CREATE` da nova. Reaplicar os `GRANT` que essas funções já têm. O `UPDATE` do cliente passa a incluir `due_day` quando o valor mudou, no mesmo bloco que já evita escrita sem mudança.

### Compatibilidade

A coluna nova é nula. Cadastro já gravado não perde nome, documento, mensalidade, indicação, recebedor nem auditoria. Não há tabela antiga destas entidades no schema ativo para migrar. Não copiar `docs/legado/07-10/`.

A assinatura de `save_client` ganha `p_due_day` sem default, no fim ou na posição que o desenvolvedor mantiver igual nos dois invólucros. Chamada antiga deixa de compilar até a aplicação enviar o dia: o passo de implementação entrega os dois juntos, e este plano não aplica o arquivo no banco hospedado.

### Backfill

Nenhum. Meses não são inseridos na migration: o «hoje» seria o dia em que o arquivo fosse aplicado, não o dia em que a função roda. Recebimento, parcela e obrigação nascem vazios.

### Validação

A suíte local, com nomes fictícios, cobre a seção 8 do plano de execução nos pontos de banco: papéis, parcela recusada vinda do cliente, recebimento menor que a mensalidade, dois recebimentos do mesmo cliente, estornado fora do conjunto, soma, imutabilidade, segundo ato, reembolso sem alterar parcela, ausência de lançamento negativo e leitura do Operador com escrita recusada. O vetor de `split_equally` usa os mesmos textos e a mesma chave que `splitEqually` (incluir R$ 1.000,00 / 3, R$ 0,01 / 3 e uma chave de recebimento fixa). O critério do mês civil usa um instante que em UTC já é o dia seguinte e em `America/Sao_Paulo` ainda é o dia anterior, com a sessão em UTC, para provar que o corte não segue o fuso da sessão.

Atualizar as listas fechadas de `01_catalog.test.sql`: funções novas; tabelas auditadas de 9 para 13; o piso de tabelas; retirar `competencies`, `receipts` e `receipt_allocations` da lista de resíduos de 07/10. Manter na lista de resíduos `competency_companies`, `settlements`, `financial_ledger`, `indicators`, `companies` e os enums `competency_status` e `distribution_source`. Manter a asserção de nenhuma coluna de percentual: o comentário que previa percentual dentro de `receipt_allocations` fica desatualizado e deve ser corrigido para não convidar a coluna. Atualizar `02_roles_matrix.test.sql`: o Operador passa a ler `audit_logs`; Visualizador e Sócio continuam sem ler. Atualizar `10_cad_roles_matrix.test.sql`: o Operador lê as mesmas linhas que o Administrador em apelido de sócio, recebedor e identificador, e lê também o apelido inativo do cliente; o Visualizador permanece como está.

### Rollback

Enquanto o arquivo não tiver sido aplicado no banco hospedado, o desfazer é reverter o código no repositório, se o responsável pedir, e recriar o banco local. Não há passo de desfazer em produção.

Se o banco local já tiver aplicado: remover as funções novas; restaurar a assinatura anterior de `save_client` e `search_clients`; restaurar as políticas de `SELECT` anteriores; `DROP TABLE` na ordem `reversal_obligations`, `receipt_allocations`, `receipts`, `competencies`; `DROP TYPE receipt_state`; `ALTER TABLE clients DROP COLUMN due_day`. Isso apaga só dados criados por esta fronteira no banco local. As outras colunas de `clients` permanecem.

---

## 6. Consultas críticas

Todas sob o RLS de quem chama. Não são views: o catálogo ativo não tem view em `public`, e esta fronteira não cria.

**Meses do horizonte.** `period_month` entre o mês civil corrente em `America/Sao_Paulo` e esse mês mais 24 meses. O estado aberto é `division_recorded_at is null`.

**Data de vencimento na competência.** Para cada par competência–cliente em que se queira mostrar o dia:

- `due_day` nulo: não há data;
- `due_day` cabe no mês (`due_day` menor ou igual ao último dia de `period_month`): a data é `make_date` do ano, do mês e de `due_day`;
- `due_day` não cabe: a data calculada é nula e o inteiro continua visível para não ser trocado pelo último dia.

**DECISÃO PENDENTE.** Essa terceira saída não escolhe texto de tela, atraso nem bloqueio. Lançamento e ato não leem essa data.

**Conjunto que o ato vai gravar.** Recebimentos da competência com `state = CONFIRMED` e sem linha em `receipt_allocations`. As parcelas mostradas antes de confirmar são cálculo de `splitEqually` na aplicação, com a chave do recebimento e as indicações ativas. Não são lidas de tabela de prévia, porque essa tabela não existe. O ato recalcula no banco e ignora o que a tela mostrou.

**Divisão gravada.** `receipt_allocations` do recebimento. É a divisão. Não recalcular por cima para exibir como se fosse o gravado.

**Reembolso.** `reversal_obligations` do recebimento: sócio devedor, valor e recebedor credor. A tela, antes de gravar a marca, mostra esse conjunto calculado com a mesma regra; a função é que grava.

**Fora da divisão.** Recebimento `REVERSED` sem linha em `receipt_allocations`.

**Fechamento da parcela.** `sum(receipt_allocations.amount)` por recebimento = `receipts.amount` para todo recebimento que tenha ao menos uma parcela.

**Fechamento da obrigação.** `sum(reversal_obligations.amount)` = `receipts.amount - coalesce(parcela do partner_id do recebedor, 0)`.

---

## 7. Riscos de dados

| Risco | Efeito | Contenção |
|---|---|---|
| O ato grava parcela imutável. Um clique errado não se desfaz no banco | Alto | A função não recebe parcela pronta; a tela mostra o conjunto antes. O modelo não oferece reabertura |
| Prévia e divisão divergem se a indicação mudar no intervalo, ou se a prévia da confirmação usar chave provisória | Médio | Só a linha do ato é divisão. Consulta anterior ao ato, já com `id`, usa a mesma chave e as indicações do momento, e é rotulada como prévia |
| Segundo envio da mesma confirmação cria outro recebimento | Médio | Não há chave única, de propósito (dois recebimentos reais podem ser iguais). A aplicação não reenvia sozinha. O banco não adivinha duplicata |
| Marca concorrente | Baixo | `FOR UPDATE` e `assert_version`. O segundo recebe versão velha ou `ALREADY_REVERSED`. Nenhum dos dois insere a obrigação outra vez |
| Confirmação concorrente com o ato | Médio | Os dois travam a competência com `FOR UPDATE`. Quem espera vê o instante já gravado e recusa o lançamento, ou o ato inclui o recebimento que entrou antes |
| Troca de sócio concorrente com o ato | Médio | O ato trava o cliente com `FOR SHARE` antes de ler as indicações. A troca espera. O conjunto do commit é o que foi lido sob a trava |
| Dois horizontes ao mesmo tempo | Baixo | Único de `period_month` e `ON CONFLICT DO NOTHING`. Só uma inserção audita |
| Mês civil pelo fuso da sessão | Alto | Expressão fixa `AT TIME ZONE 'America/Sao_Paulo'`. Teste com sessão UTC |
| Operador tratado como quem grava cadastro, ou Visualizador tratado como quem lê a trilha | Alto | `SELECT` com `can_operate()`. Escrita com `is_admin()`. Teste de matriz dos dois papéis |
| Parcela SQL diferente de `splitEqually` | Médio | Mesmo vetor nos dois lados. Restrição diferida recusa soma diferente, parcela negativa ou diferença maior que um centavo |
| Copiar percentual, `indicator_id` ou estados do legado, ou coluna de ajuste da modelagem antiga da fundação | Alto | Este arquivo é o contrato. A modelagem da fundação, nesse ponto, fica como proposta não adotada pelo plano («campo oficial de ajuste do centavo») |
| Implementar Liquidada, Em conferência ou compensação geral porque o Brain `09` as nomeia | Alto | Não há coluna de status além do instante, nem tabela de liquidação ou compensação |
| Guardar o centavo numa coluna própria e chamar isso de decisão oficial | Médio | Proibido. A forma é proposta de guarda dentro da parcela |
| Mostrar atraso ou empurrar dia 31 para o fim de fevereiro | Médio | Sem coluna de atraso. A consulta não substitui o dia. Pendência segue aberta |
| Aplicar o arquivo no banco hospedado | Alto | Fora desta modelagem e fora do passo de implementação até pedido explícito |
| Leitura nova da auditoria pelo Operador expõe o que a trilha de cadastro já guarda | Aceito pela resposta de 16/12/2026 | Não se redacta a trilha nesta fronteira. O parecer de segurança confere o `GRANT` |

Não há perda de dado já gravado: a única alteração de tabela existente é a coluna nula `due_day` e o alargamento de `SELECT`.

---

## 8. Handoff ao desenvolvedor

Implementar só depois do fluxo de telas e dentro do passo 3 do plano. Não aplicar no banco hospedado. Não publicar. Não copiar o legado. Não editar o Brain nem este contrato sem o responsável. Não batizar código de feature.

- [ ] Criar os dois arquivos da seção 5, sem executá-los no Supabase hospedado.
- [ ] `competencies` com `period_month` e `division_recorded_at` apenas. Sem enum de estado. Sem Liquidada e sem Em conferência.
- [ ] `ensure_competencies` idempotente, fuso `America/Sao_Paulo`, mês corrente inclusive até +24 meses inclusive, sem criar mês passado, auditoria `SYSTEM` só quando inserir.
- [ ] `clients.due_day` `smallint` nulo, 1 a 31, inclusive 29, 30 e 31. `save_client` e `search_clients` atualizados. Sem data copiada por competência. Sem atraso.
- [ ] Quando o dia não existir no mês, a consulta devolve data nula e mantém o inteiro. Não gravar o último dia do mês.
- [ ] `receipts` com os campos da seção 2.3. Texto → `to_money` → maior que zero. Sem teto pela mensalidade. Sem único de cliente por competência. Sem comprovante.
- [ ] `confirm_receipt` sem parâmetro de parcela. Recusa inativo, mês diferente e competência que já tem o instante.
- [ ] `receipt_allocations` com recebimento, sócio e `amount`. Sem percentual e sem ajuste. Imutável depois do insert. Parcela `0.00` é permitida; recebimento zero não é.
- [ ] `private.split_equally` replica `splitEqually` para pesos iguais. Chave do ato: `receipt_id`. Teste com o mesmo vetor do domínio.
- [ ] `record_division` só com `is_admin()`, tudo ou nada. Conjunto vazio ainda grava o instante. Cliente sem indicação ativa recusa o ato inteiro. GUC impede insert fora do ato.
- [ ] `mark_receipt_reversed` por Administrador ou Operador, com `assert_version`. Sem parcela: só o estado. Com parcela: obrigações da seção 2.5 e parcelas intocadas. Segunda marca não insere.
- [ ] Obrigação aponta o recebedor, não a linha de Pix ou de conta bancária. Sem `paid_at` e sem status.
- [ ] RLS da seção 2.7. Operador lê apelido, recebedor, identificador e auditoria; não os grava. Visualizador não ganha essa leitura. Sócio continua com zero linhas de negócio. Comprovante e `profiles` ficam como estão.
- [ ] Auditoria append-only da seção 2.8. Motivo opcional.
- [ ] Atualizar os testes de catálogo e de matriz citados na seção 5. Nomes fictícios.
- [ ] A aplicação não reenvia a confirmação sozinha. O token de versão do recebimento viaja como no cadastro, sem perder microssegundo.
- [ ] Não criar `compensations`, `settlements`, `competency_status`, `organization_id`, coluna de percentual nem vínculo de comprovante.

O desenho das telas fica com `design-ui-ux`. Este arquivo não define layout. A tela precisa, quando for desenhada, separar prévia de divisão gravada, mostrar o conjunto antes do ato e mostrar quem deve quanto à conta antes da marca posterior. `/apuracao` continua placeholder.

---

## 9. Gate

**APTA PARA IMPLEMENTAÇÃO.**

Não há perda de dado já gravado sem tratamento. A cardinalidade da seção 2.9 está fechada. A soma da parcela e a soma da obrigação estão definidas. O centavo não está em aberto como regra financeira: a proposta de guarda, contratada pelo plano aprovado, é o valor dentro da parcela de `splitEqually`, sem coluna de ajuste e sem virar RAT.

Continuam abertas e não bloqueiam lançamento nem ato:

- **DECISÃO PENDENTE.** Efeito de a data de vencimento passar.
- **DECISÃO PENDENTE.** O que mostrar quando o mês não tem o dia 29, 30 ou 31. O cadastro aceita o inteiro. A consulta não substitui pelo último dia.

Também seguem pendentes no plano e não bloqueiam este fluxo, desde que o limite já combinado continue: P-02b (o Sócio segue sem dado), P-05c2, P-20, P-26, P-24, P-25, P-16, P-15, P-18, P-22, U-C11, e as condições de em conferência, liquidação e reabertura. Nenhuma delas é promovida a RAT por este arquivo.
