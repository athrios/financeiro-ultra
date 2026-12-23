# Plano antes de publicar — status da época, atraso, mês curto e leitura do Sócio

Data: 23/12/2026. Agente: `engenheiro-software`.
Este arquivo é **plano**. Não cria RAT, não altera o Brain, não altera os planos de FND-001 e CAD-001, não implementa, não cria nem aplica migration e não publica. Não é autorização de implementação nem de publicação.

---

## ⚠ Bloqueio no topo

**Atualização 23/12/2026, depois deste plano.** O responsável respondeu P-A, P-B e P-C. As respostas estão na seção 3, itens 9 a 11. Não são RAT. A mudança 1 deixa de estar bloqueada por falta dessas três respostas. Este arquivo continua sem autorizar implementação, migration hospedada ou publicação.

As mudanças 2 (atraso), 3 (mês curto) e 4 (Sócio com leitura de Visualizador) estão planejadas. Como o responsável escolheu fazer as quatro antes de migrar e publicar (resposta 8), a publicação continua travada até as quatro estarem implementadas e validadas.

---

## Como ler

- **Fato** — o que o código, as migrations ou os documentos mostram hoje.
- **Resposta do responsável** — as respostas de 23/12/2026 listadas na seção 3. Mandam neste plano. **Não são RAT** e não vão para `11-Decisoes.md`.
- **Proposta** — escolha técnica deste plano. Só passa a valer se o responsável aprovar este arquivo.
- **DECISÃO PENDENTE** — o plano para nesse ponto e não escolhe.

Fontes lidas: `brain-mensalidades-rateio/00-MOC.md`, `11-Decisoes.md`, `09-Competencias-e-Liquidacao.md`, `10-Seguranca-e-Auditoria.md`; `docs/diagnostico/03-plano-execucao.md`, `04-modelagem-dados.md`, `07-seguranca.md`, `08-qa.md`, `09-relatorio.md`; e o código citado em cada seção.

---

## 1. Objetivo

Antes da migração hospedada e da publicação, deixar quatro ajustes prontos, testados e revisados no ambiente local:

1. O status do vencimento (Pendente, Parcial, Liquidado) compara o que foi recebido com a mensalidade **daquele mês**, não com a atual.
2. O quadro de vencimentos **mostra atraso** quando a data passou e o mês ainda não está Liquidado, sem impedir lançamento.
3. Quando o dia cadastrado não existe no mês (ex.: 30 em fevereiro), a data passa a ser o **último dia** daquele mês.
4. O papel **Sócio** passa a ler exatamente o que o Visualizador lê, sem escrita.

O sistema continua só no controle gerencial (RAT-D001). Nada aqui grava status, divisão, multa, juros ou muda estado de pagamento.

---

## 2. Estado atual (fatos)

### 2.1 Status do vencimento

- `paymentStatus(received, monthly)` em `src/domain/competencias/payment-status.ts`: recebido ≤ 0 → Pendente; recebido < mensalidade → Parcial; senão → Liquidado. `confirmedReceiptCents` soma só recebimentos `CONFIRMED` do cliente; Estornado fica de fora.
- A página `src/app/(app)/competencias/[id]/page.tsx` (linha 125) chama `paymentStatus(confirmedReceiptCents(receipts, row.clientId), parseMoney(row.monthlyValue))`.
- `monthlyValue` vem de `listDueDates` em `src/server/competencias/competencias.ts`, que lê `clients.default_monthly_value` — **o valor atual**. O comentário do tipo `DueDateRow` diz "Mensalidade atual do cliente".
- Não há tabela, coluna nem vigência de mensalidade por mês. `client_partners` também não tem vigência (de propósito, RAT-D025). O status não é gravado em banco.
- A trilha `audit_logs` registra cada `UPDATE` em `clients` com as colunas alteradas antes e depois (`private.audit_row_change` em `20261023000200_audit.sql`), e o `CREATE` com a linha inteira. Logo, **as mudanças de `default_monthly_value` feitas desde a criação de cada cliente estão na trilha**, com o instante (`created_at`). A trilha não foi feita para ser a fonte da regra; só se registra que o dado existe.
- Segurança registrou o ponto como SEG-RV-02 (informativo); o relatório o lista como decisão do responsável.

### 2.2 Vencimento e mês curto

- `clients.due_day smallint`, nulo ou 1–31, gravado só por `save_client` com `require_admin()` (`20261216000100_competencies_receipts.sql`, seção 3). O comentário da coluna diz: "Não é data por competência e não mede atraso."
- `dueDateInMonth(dueDay, period)` em `src/domain/competencias/calendar.ts` devolve `null` quando o dia não cabe no mês. O cabeçalho do arquivo afirma que o dia não vira o último dia.
- `dueDateInMonth` é usado em dois lugares: `listDueDates` (quadro de vencimentos da competência) e `receipt-form.tsx` linha 55 (texto "Dia de vencimento: 30 (dd/mm/aaaa)" no formulário de lançamento).
- `calendar.test.ts` linhas 51–52 afirmam que 31 em fevereiro de 2026 e 29 em fevereiro de 2027 dão `null`.
- O quadro mostra as colunas Cliente, Dia, Data, Status. Com o dia que não cabe, a célula Data fica vazia.
- O quadro lista **todos os clientes com `due_day` preenchido, ativos e inativos** (`listDueDates` lê `active` mas a página não o usa).

### 2.3 Atraso

- Não existe texto nem cálculo de atraso. QA C17 e o parecer de segurança confirmaram isso.
- O lançamento não depende de vencimento: `confirm_receipt` exige papel, competência aberta, data no mês, cliente, recebedor e sócio ativos. Nada de vencimento.

### 2.4 Papéis: o que o Visualizador lê hoje

**No banco.** `private.has_role` lê `profiles` ativo com `id = auth.uid()`. `can_read_business()` = Administrador, Operador ou Visualizador (`20261023000300_access.sql`, linha 115, com o comentário "PARTNER fora até P-02b"). `can_operate()` = Administrador ou Operador. O Sócio não passa em nenhuma.

| Objeto | Regra de leitura | Visualizador lê? |
|---|---|---|
| `partners` (todos, ativos e inativos) | `can_read_business()` | sim |
| `clients` (todos, com documento, mensalidade, dia, observações) | `can_read_business()` | sim |
| `client_partners` | `can_read_business()` | sim |
| `client_aliases` | `can_operate()` ou (ativo e `can_read_business()`) | só os ativos |
| `competencies`, `receipts`, `receipt_allocations`, `reversal_obligations` | `can_read_business()` | sim (inclusive os ids `receiver_id` e `creditor_receiver_id`, sem o nome) |
| `proof_files` e o bucket `proofs` (leitura) | `can_read_business()` e `proof_readable` | sim |
| `public.search_clients` | `SECURITY INVOKER`, segue o RLS acima | sim |
| `private.ensure_competencies` (via `public.ensure_competencies`) | exige `can_read_business()`; insere o horizonte com origem `SYSTEM` | executa |
| `receivers`, `receiver_identifiers`, `partner_aliases`, `audit_logs` | `can_operate()` | **não** |
| `public.search_aliases` | devolve vazio sem `can_operate()` | **não** |
| `profiles` de outras pessoas | próprio ou `is_admin()` | **não** |
| Qualquer escrita (cadastro, recebimento, estorno, divisão, dia de vencimento, comprovante) | `require_operate()` / `require_admin()` / `can_operate()` | **não** |

**Na aplicação.**

- Menu (`src/lib/navigation.ts`): Dashboard (vazio), Competências, Recebimentos, Clientes; Pendências, Apuração e Compensações aparecem como "Em breve". Não vê Importar comprovantes, Sócios, Apelidos, Usuários, Parâmetros.
- `/competencias/[id]`: vê o estado, a frase "Divisão gravada em … Não aceita lançamento novo." quando é o caso, o quadro de vencimentos com status, e a lista de recebimentos **sem a coluna Recebedor** (`showReceiver = canOperate`). Não vê Lançar recebimento, Gravar a divisão, nem a frase "Esta competência já não aceita lançamento." (essa só aparece para quem opera).
- `/recebimentos` e `/recebimentos/[id]`: vê dados, prévia ou divisão gravada; **não vê recebedor, nem Estornar, nem o bloco Reembolso** (`canOperate`). `/recebimentos/novo` mostra "Sem permissão" (`guardOperatePage`).
- `/clientes` e `/clientes/[id]`: lê; sem Editar e sem inativar; nomes dos sócios sem link; só apelidos ativos. `/clientes/novo` e `/editar` mostram "Sem permissão" (`guardAdminPage`).
- API: `GET /api/comprovantes/[id]/url` permitido (`PROOF_READ_ROLES`); `POST /api/comprovantes` recusado (`PROOF_UPLOAD_ROLES`).

Isto confirma o que o pedido descreve: o Visualizador consulta competência e recebimento, sem lançar, sem estornar e sem ver o nome do recebedor.

### 2.5 Papéis: o que o Sócio vê hoje

- `src/app/(app)/layout.tsx` linha 48: `role === "PARTNER"` → shell mínimo com `PartnerNoScopeState`, sem menu.
- `src/server/authorization.ts`: `isPartnerWithoutScope`, `canAccessNavItem` nega tudo, `decideAccess` devolve `partner-no-scope` em qualquer rota.
- `navigation.ts`: `ALL_BUT_PARTNER` em todos os itens que o Visualizador vê.
- `src/server/proofs/access.ts`: `PROOF_READ_ROLES` sem `PARTNER`.
- No banco: nenhuma linha de negócio. Testes pgTAP afirmam zero linhas para o Sócio em `02_roles_matrix`, `06_proof_files_storage`, `10_cad_roles_matrix` e `13_competencies_receipts`; `authorization.test.ts` afirma o estado sem escopo.
- O perfil de Sócio exige `partner_id` (`profiles_partner_role_requires_partner`). `private.current_partner_id()` devolve o sócio só se o perfil e o cadastro do sócio estiverem ativos. `has_role` não olha se o cadastro do sócio está ativo.

---

## 3. Respostas do responsável (23/12/2026)

Mandam neste plano. **Não são RAT.**

1. **Mês fechado / QA-02:** manter como está. O botão Lançar recebimento some e a frase "Esta competência já não aceita lançamento." permanece. Não redesenhar.
2. **Status:** usar a mensalidade da época daquele mês, não a atual. Mudança posterior da mensalidade não muda o rótulo de meses anteriores. O rótulo continua sem gravar divisão e sem alterar valores gravados.
3. **Atraso:** quando a data de vencimento passa e o pagamento ainda não está liquidado, mostrar que está atrasado. Não impedir o lançamento.
4. **Mês curto:** dia que não cabe no mês vira o último dia daquele mês.
5. **P-02b:** o Sócio vê o mesmo que o Visualizador, só leitura, inclusive os outros sócios.
6. **SEG-CR-01 e SEG-RV-01:** depois da publicação. Fora deste plano, salvo se a mudança nova os agravar.
7. Depois destas mudanças, o responsável autorizou aplicar as migrations no banco hospedado e publicar. **Este plano não executa essa autorização**; só descreve o que precisa estar pronto antes.
8. As quatro mudanças (itens 2 a 5) vêm antes de migrar e publicar.
9. **P-A:** vale a mensalidade do primeiro dia do mês. Se a mensalidade mudar no meio do mês, o valor novo vale a partir do mês seguinte.
10. **P-B:** mudar a mensalidade no meio do mês não muda o rótulo do mês corrente. Exemplo aceito: em 1º de dezembro a mensalidade era R$ 1.000; em 23 de dezembro passa a R$ 1.200; dezembro continua comparado com R$ 1.000; os R$ 1.200 valem a partir de janeiro. Os meses futuros, que ainda não chegaram no dia 1º, usam a mensalidade vigente quando esse dia 1º chegar.
11. **P-C:** para clientes e meses sem histórico, usar a mensalidade atual no dia em que a mudança entrar. Os meses antigos ficam com esse valor. A partir daí o histórico passa a valer. Não reconstruir valores antigos pela trilha de auditoria.
12. **Atraso no dia do vencimento:** no próprio dia ainda não está atrasado. O aviso começa no dia seguinte. O lançamento continua liberado.
13. **Cliente inativo:** não mostra o aviso de atraso.
14. **Sócio inativo:** se o cadastro do sócio estiver inativo e o login continuar ativo, ele continua vendo o mesmo que o Visualizador, só leitura.
15. **DP-01, cliente criado depois do dia 1º:** no mês de criação, o status usa a mensalidade atual até esse mês acabar. Se a mensalidade mudar ainda nesse mês, o status desse mês acompanha. A partir do mês seguinte, vale a regra do dia 1º.
16. **DP-02, mudança no próprio dia 1º:** o valor novo já vale para aquele mês.

---

## 4. Escopo

### Incluído

- Mudança 1: status com a mensalidade da época, pela regra da seção 3, itens 9 a 11.
- Mudança 2: aviso de atraso no quadro de vencimentos.
- Mudança 3: último dia do mês para dia que não cabe; efeito no quadro, no formulário de lançamento e no atraso.
- Mudança 4: Sócio com a leitura do Visualizador, no banco (RLS e funções) e na aplicação (menu, telas, API de comprovante).
- Testes Vitest e pgTAP atualizados; migrations novas preparadas no repositório, aplicadas só no Postgres local.
- Lista do que precisa estar pronto antes da migração hospedada e da publicação (seção 7).

### Fora deste plano

- Apuração completa, compensações, liquidação, importação, OCR, painel com números.
- QA-02 (resposta 1: manter).
- SEG-CR-01 e SEG-RV-01 (resposta 6), salvo agravamento — ver seção 8.
- Commit, migração no banco hospedado e publicação. Ficam para pedido posterior, depois de implementação, segurança, QA e relatório.
- Multa, juros, mudança de status por atraso, bloqueio de lançamento por atraso, e-mail ou notificação de atraso.
- Escrita de qualquer tipo para o Sócio. Visão própria do Sócio ("só os meus clientes", destaque do próprio nome).
- Ampliar o Visualizador.
- Mudar o Brain, os planos de FND-001/CAD-001 ou `11-Decisoes.md`.

---

## 5. As quatro mudanças

### 5.1 Mudança 1 — Status com a mensalidade da época

#### 5.1.1 Fato

Só existe o valor atual (seção 2.1). Hoje o rótulo de qualquer mês usa esse valor; mudar a mensalidade muda o rótulo de todos os meses.

#### 5.1.2 Resposta do responsável

Usar a mensalidade da época. Mudança posterior não altera o rótulo de meses anteriores. Nada é gravado como status.

#### 5.1.3 O que qualquer solução exige (proposta, independente das respostas)

- **Dado persistente novo.** Sem guardar algo, o sistema não lembra valores antigos. Isto obriga o passo de `modelagem-dados`.
- **Forma sugerida para a modelagem avaliar:** um histórico de mensalidade por cliente, só de inclusão (sem `UPDATE`/`DELETE`), com o valor e o instante a partir do qual vale (`timestamptz`), gravado na mesma transação de `save_client` quando o cliente é criado ou quando `default_monthly_value` muda. Leitura com a mesma regra de `clients` (`can_read_business()`); escrita só pelo caminho de `save_client` (que já exige Administrador). Auditado pelo mecanismo existente. Sem percentual, sem status gravado, sem ligação com divisão.
- Essa forma permite aplicar qualquer uma das regras de P-A (início do mês, fim do mês, data de vencimento) sem tarefa agendada. A opção (d) de P-A pede outra forma: guardar o valor no momento em que a divisão é gravada.
- O status continua calculado na hora, com `paymentStatus`; só muda o segundo argumento.
- **Não** mexer em `private.assert_allocation_set`, `assert_reversal_from_obligation` e `assert_reversal_from_receipt` (funções `SECURITY DEFINER` que o parecer pediu para não ganharem escrita).

#### 5.1.4 Respostas de P-A, P-B e P-C

Respondidas pelo responsável em 23/12/2026. Ver seção 3, itens 9 a 11. Não são RAT.

- Vale a mensalidade do primeiro dia do mês.
- Mudança no meio do mês não altera o rótulo do mês corrente. O valor novo vale a partir do mês seguinte.
- Sem histórico: mensalidade atual no dia da implantação. Sem reconstrução pela auditoria.

A modelagem ainda precisa transformar isso em estrutura. Este plano não implementa.

### 5.2 Mudança 2 — Aviso de atraso

#### Resposta do responsável

Mostrar atraso quando a data de vencimento passa e o pagamento não está liquidado. Não impedir lançamento.

#### Proposta

- **Ainda não liquidado** = status Pendente ou Parcial. Liquidado nunca aparece atrasado. Estornado não entra na soma (como hoje), então um mês cujo único recebimento foi estornado volta a Pendente e pode aparecer atrasado.
- **Data passou** = a data civil de hoje em `America/Sao_Paulo` é **posterior** à data de vencimento calculada (resposta 4 incluída). No próprio dia do vencimento ainda não está atrasado. Leitura literal de "a data passa"; se o responsável quiser que o próprio dia já conte, recusa esta linha na aprovação.
- **Sem dia de vencimento** → sem data → sem atraso (o cliente nem aparece no quadro, como hoje).
- **Onde aparece:** só no quadro de vencimentos de `/competencias/[id]`, na coluna Status, como um selo "Atrasado" ao lado de Pendente ou Parcial (o selo do status não muda de nome). Não aparece na lista de competências, no formulário de lançamento, na ficha do recebimento, nem no Dashboard.
- **Quem vê:** todos que veem o quadro (Administrador, Operador, Visualizador e, com a mudança 4, Sócio).
- **Cálculo:** função pura nova no domínio (ex.: `isOverdue(status, dueDate, today)`), sem gravação. O "hoje" sai de `civilDateParts` (mesmo corte do horizonte). A página já depende de sessão (dado de requisição); o desenvolvedor segue a regra do Next 16 para horário atual (`node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`, seção "Random values and timestamps") e não deixa o "hoje" ser pré-renderizado.
- **Não** cria multa, juros, status novo gravado, bloqueio, e-mail ou mudança no `confirm_receipt`.
- **Clientes inativos** que têm dia de vencimento continuam no quadro (fato 2.2). Proposta: aplicar a mesma regra, sem exceção, por ser a leitura literal da resposta 3. Se o responsável preferir esconder o atraso de cliente inativo, recusa esta linha na aprovação.
- **Dependência da mudança 1:** o atraso usa o status. Enquanto a mudança 1 não for implementada, o atraso usa o status atual (mensalidade atual). Quando a mudança 1 entrar, o atraso passa a usar o status da época sem outra mudança.

### 5.3 Mudança 3 — Mês curto

#### Resposta do responsável

Dia que não cabe no mês vira o último dia daquele mês.

#### Proposta

- `dueDateInMonth` passa a devolver `aaaa-mm-último` quando `dueDay` > último dia do mês. Dia nulo continua sem data. O inteiro gravado continua 1–31 e **não é alterado** no banco nem na tela de cliente.
- Exemplos: dia 30 → 28/02/2027 e 29/02/2028; dia 31 → 30/04/2027; dia 29 → 28/02/2027.
- **Quadro de vencimentos:** a coluna Dia continua mostrando o dia cadastrado (ex.: 30); a coluna Data deixa de ficar vazia e mostra o último dia (ex.: 28/02/2027). Proposta mínima: sem texto extra. A UI pode acrescentar uma marca discreta ("último dia do mês") se achar necessário — decisão de `design-ui-ux`, sem nova regra.
- **Formulário de lançamento:** o texto "Dia de vencimento: 30 (…)" passa a mostrar a data ajustada, pela mesma função.
- **Atraso:** usa a data ajustada. Dia 30 em fevereiro de 2027 fica atrasado a partir de 01/03/2027 (se não Liquidado).
- **Sem efeito** em lançamento, data do pagamento, divisão ou competência. `dateBelongsToMonth` não muda.
- Atualizar o comentário do cabeçalho de `calendar.ts` e os testes de `calendar.test.ts` (linhas 51–52 passam a esperar o último dia).
- O comentário da coluna `clients.due_day` no banco ("não mede atraso") fica desatualizado. Proposta: atualizar o texto só se já houver migration nova neste pacote (haverá, pela mudança 4); não justifica migration sozinho.

### 5.4 Mudança 4 — Sócio com a leitura do Visualizador

#### Resposta do responsável

O Sócio vê o mesmo que o Visualizador, só leitura, inclusive os outros sócios. Sem escrita.

#### O que o Sócio passará a ler (proposta)

Exatamente a coluna "Visualizador lê?" da seção 2.4, sem tirar nem pôr:

- **Passa a ler:** todos os sócios, todos os clientes (com documento completo, mensalidade, dia, observações), indicações, apelidos ativos de cliente, competências, recebimentos (sem nome do recebedor), divisões gravadas de todos os sócios, obrigações de reembolso (no banco; a tela não mostra o bloco), comprovantes pela URL assinada, busca de clientes, e o disparo do horizonte de competências (`ensure_competencies`, como o Visualizador).
- **Continua sem ler:** recebedores, Pix, contas, variações de nome, apelidos de sócio, apelidos inativos de cliente, auditoria, perfis de outras pessoas.
- **Continua sem escrever:** nada muda em `require_operate()`, `require_admin()`, `can_operate()`, `is_admin()`, nos `GRANT`s nem nas políticas de escrita.

Observação para o responsável: igualar ao Visualizador inclui os **comprovantes** e o **documento (CPF/CNPJ) dos clientes**, porque o Visualizador os lê hoje (RAT-D023: leitura sem máscara).

#### Banco (proposta, para `modelagem-dados` confirmar)

- Uma migration nova, depois de `20261223000100_deferred_trigger_definer.sql`, que redefine `private.can_read_business()` para: Administrador, Operador ou Visualizador ativos **ou** Sócio ativo cujo cadastro de sócio está ativo (`private.current_partner_id() is not null`). Mesma assinatura, `security definer`, `search_path = ''`, mesmos `GRANT`/`REVOKE`.
- Efeito: todas as políticas e funções que usam `can_read_business()` (seção 2.4) passam a incluir o Sócio de uma vez. Nenhuma política nova, nenhuma tabela nova.
- `can_operate()` e `is_admin()` não mudam. `search_aliases` continua vazio para o Sócio.
- Atualizar o comentário "PARTNER fora até P-02b" e o comentário da coluna `due_day` (mudança 3).

#### Aplicação (proposta)

- `navigation.ts`: os itens que hoje usam `ALL_BUT_PARTNER` passam a incluir `PARTNER` (Dashboard, Competências, Recebimentos, Pendências, Apuração, Compensações, Clientes). `OPERATIONAL`, `READ_CADASTRO` e `ADMIN_ONLY` não mudam.
- `authorization.ts` e `layout.tsx`: o Sócio com cadastro de sócio ativo entra no shell normal com o mesmo menu do Visualizador. O rótulo do usuário continua "Sócio", sem o nome do sócio (regra de UI 2.7.3 mantida; mudar isso é decisão de UI, fora do mínimo).
- Telas: o Sócio cai em todos os ramos "não opera" que já existem (`canOperate`, `isAdmin`, `canOpenPartner` falsos; `guardOperatePage` e `guardAdminPage` mostram "Sem permissão"). Nenhum ramo novo de tela é necessário.
- `proofs/access.ts`: `PARTNER` entra em `PROOF_READ_ROLES`; não entra em `PROOF_UPLOAD_ROLES`.
- Server Actions (`authorizeOperate`, `authorizeAdmin`) não mudam: continuam recusando o Sócio.
- `PartnerNoScopeState` não é removido (RAT-D012): passa a servir ao Sócio cujo cadastro de sócio está inativo, para ele não cair em telas vazias ou em erro de `ensure_competencies`. A forma de o layout saber disso fica com o desenvolvedor (ex.: a leitura do próprio cadastro de sócio pelo RLS).

#### Ponto não respondido (proposta, não bloqueia)

O responsável não disse o que vale para um Sócio cujo cadastro de sócio foi **inativado** mas cujo login continua ativo. Proposta, seguindo "em dúvida, negar": esse Sócio continua sem dado (tela de sem escopo). Se o responsável quiser que ele leia, recusa esta linha na aprovação.

---

## 6. Impacto

### Dados

| Mudança | Dado persistente | Migration |
|---|---|---|
| 1 — Status da época | **Sim**: histórico ou retrato da mensalidade (forma depende de P-A) e carga inicial (depende de P-C) | Sim, depois das respostas |
| 2 — Atraso | Não | Não |
| 3 — Mês curto | Não (só comentário de coluna, opcional) | Só comentário, dentro da migration da mudança 4 |
| 4 — Sócio | Não muda tabela; redefine `private.can_read_business()` | Sim |

Ordem das migrations locais, que precisa ser preservada no banco hospedado: `20261216000100_competencies_receipts.sql` → `20261216000200_operator_read.sql` → `20261223000100_deferred_trigger_definer.sql` → migration da mudança 4 → migration da mudança 1 (quando existir). `src/types/database.types.ts` é regenerado depois.

### Tela

| Tela | Mudança |
|---|---|
| `/competencias/[id]`, quadro de vencimentos | Selo "Atrasado" (2); Data preenchida no mês curto (3); status com a mensalidade da época (1, depois das respostas) |
| `/recebimentos/novo` | Data ajustada no texto do vencimento (3). Sem atraso |
| Shell e menu | Sócio entra com o menu do Visualizador (4) |
| Todas as telas que o Visualizador lê | Passam a abrir para o Sócio, sem ação de escrita (4) |
| Tela de sem escopo | Fica só para Sócio com cadastro inativo (4, proposta) |
| Formulário de cliente | Possível nota sobre a partir de quando vale a nova mensalidade (1, depende de P-A/P-B) |
| Mês fechado (QA-02) | Nenhuma (resposta 1) |

### Servidor e domínio

- `payment-status.ts`: nova função de atraso; `paymentStatus` inalterada.
- `calendar.ts`: `dueDateInMonth` com último dia.
- `competencias.ts` (`listDueDates`): a mensalidade passa a vir da regra da época (mudança 1, depois das respostas); o resto inalterado.
- `authorization.ts`, `navigation.ts`, `layout.tsx`, `proofs/access.ts`: mudança 4.

### Segurança

- Nenhuma escrita nova para nenhum papel. A ampliação de leitura do Sócio é a pedida (resposta 5), igual à do Visualizador.
- `ensure_competencies` passa a ser executável pelo Sócio. Ele já é pelo Visualizador; insere só o horizonte, com origem `SYSTEM`.
- Mudança 1 pode criar escrita nova (histórico) dentro de `save_client`. Precisa ficar no caminho que já exige Administrador e ter teste pgTAP sob `authenticated`.

### Testes

- Vitest: `calendar.test.ts` (mês curto, bissexto), `payment-status.test.ts` (atraso: Pendente/Parcial/Liquidado × antes/no dia/depois; sem data), `authorization.test.ts` e testes de navegação (Sócio com o menu do Visualizador; Sócio sem escopo quando o cadastro está inativo), `proofs` (Sócio lê, não envia).
- pgTAP: trocar as asserções de "Sócio sem linhas" em `02`, `06`, `10` e `13` por "Sócio lê o mesmo que o Visualizador e não escreve"; acrescentar Sócio com cadastro de sócio inativo = sem linhas; garantir que Sócio continua sem `receivers`, `receiver_identifiers`, `partner_aliases`, `audit_logs` e com `search_aliases` vazio; escrita do Sócio recusada em todas as RPCs. Mudança 1: testes da regra escolhida, depois das respostas.
- A suíte pgTAP espera banco vazio; rodar em banco local limpo.

---

## 7. O que precisa estar pronto antes da migração hospedada e da publicação

Este plano **não executa** a resposta 7. Lista só o que precisa estar pronto, para um pedido posterior:

1. P-A, P-B e P-C respondidas e a mudança 1 implementada (resposta 8 exige as quatro mudanças antes).
2. As quatro mudanças implementadas, com parecer de segurança sem achado alto ou crítico aberto e QA aprovado (com ou sem ressalvas aceitas pelo responsável).
3. `npm test`, checagem de tipos e `npm run db:test` em banco local limpo, todos passando, com os resultados registrados (os de 16/12/2026 não valem mais).
4. As migrations na ordem da seção 6, todas no repositório; `database.types.ts` regenerado.
5. Relatório do `relator` atualizado.
6. Decisão do responsável sobre o versionamento (as migrations ainda não estão no Git; commit está fora deste plano).
7. Código e banco seguem juntos: o código novo depende de `can_read_business()` nova e, depois, do dado da mudança 1.

Nada disso autoriza migrar ou publicar. A execução é outro pedido.

---

## 8. SEG-CR-01 e SEG-RV-01

- **SEG-CR-01** (guarda de `division_recorded_at`): nenhuma das quatro mudanças escreve em `competencies`. Não agrava. Fica para depois (resposta 6).
- **SEG-RV-01** (cobertura das conferências adiadas no pgTAP): as mudanças 2, 3 e 4 não tocam nas três funções nem nos gatilhos adiados. Não agrava. A mudança 1 **não deve** ganhar gatilho adiado nem usar essas funções; se a modelagem propuser gatilho adiado com `SECURITY DEFINER`, isso volta à segurança antes de implementar, porque repetiria o cenário de SEG-RV-01.

---

## 9. Ordem de execução e handoffs

Cada passo só começa com o anterior concluído. Passo 0 é a porta.

0. **Aprovação deste arquivo** pelo responsável, e respostas P-A, P-B e P-C. As mudanças 2, 3 e 4 podem seguir com a aprovação; a mudança 1 só com as respostas.
1. **`modelagem-dados`** — há dado persistente: (a) mudança 4, redefinição de `can_read_business()` e efeito em cada política e função listada na seção 2.4; (b) mudança 1, depois das respostas, forma do histórico/retrato, carga inicial (P-C), RLS, escrita só via `save_client`, auditoria. Não aplicar migration hospedada.
2. **`design-ui-ux`** — mudança relevante de tela: selo "Atrasado" no quadro, Data no mês curto (com ou sem marca), entrada do Sócio no shell com o menu do Visualizador e o estado do Sócio com cadastro inativo. Mudança 1: nota no formulário de cliente, se a resposta de P-A/P-B pedir. Sem tocar no QA-02.
3. **`desenvolvedor`** — implementar 2, 3 e 4 primeiro; 1 depois das respostas e da modelagem. Testes, migrations só no repositório e no Postgres local. Não aplicar no hospedado, não publicar, não fazer commit sem pedido, não aprovar a própria entrega.
4. **`seguranca`** — parecer independente: leitura do Sócio igual à do Visualizador e nada além; nenhuma escrita nova; `ensure_competencies` para o Sócio; histórico da mensalidade (mudança 1); conferir que SEG-CR-01 e SEG-RV-01 não foram agravados.
5. **`qa`** — validação contra a seção 10, incluindo navegador para o Sócio e para o selo de atraso.
6. **`relator`** — relatório curto. Não transforma resposta ou proposta em RAT.

---

## 10. Critérios de aceite

Mudança 1 (só depois das respostas; o critério exato depende de P-A, P-B e P-C):

1. Mudar a mensalidade de um cliente não muda o status de meses que, pela regra escolhida, já têm valor congelado.
2. Meses abertos seguem a regra escolhida em P-B.
3. Meses e clientes sem histórico seguem a regra escolhida em P-C.
4. O status continua sem ser gravado; nenhuma divisão, parcela, obrigação ou valor de recebimento é alterado.
5. Só o Administrador muda a mensalidade (como hoje); a mudança fica na auditoria.

Mudança 2:

6. Cliente com status Pendente ou Parcial e data de vencimento anterior a hoje (Brasília) mostra "Atrasado" no quadro.
7. No próprio dia do vencimento não mostra atraso. Liquidado nunca mostra atraso. Cliente sem dia de vencimento não mostra atraso.
8. O lançamento continua possível em competência aberta, com ou sem atraso. Nenhum valor, status gravado, multa ou juros aparece.
9. O "hoje" é o dia civil de `America/Sao_Paulo`; o teste não depende do fuso da máquina.

Mudança 3:

10. Dia 30 em fevereiro de 2027 mostra 28/02/2027; dia 29 em fevereiro de 2028 mostra 29/02/2028; dia 31 em abril mostra 30/04.
11. A coluna Dia e o cadastro do cliente continuam mostrando o dia gravado (1–31); o banco não muda o valor.
12. O formulário de lançamento mostra a mesma data ajustada.
13. O atraso usa a data ajustada.

Mudança 4:

14. O Sócio com cadastro de sócio ativo lê exatamente as tabelas e funções da coluna "Visualizador lê?" da seção 2.4, e nada da lista "não".
15. O Sócio é recusado no banco em confirmar recebimento, estornar, gravar divisão, salvar cliente, sócio, recebedor, dia de vencimento e enviar comprovante, mesmo com pedido direto.
16. O Sócio vê o mesmo menu e as mesmas telas do Visualizador, sem botões de escrita, sem coluna Recebedor, sem bloco Reembolso; telas de escrita pela URL mostram "Sem permissão".
17. O Visualizador não ganha nenhuma leitura nova (testes pgTAP de 16/12/2026 do Visualizador continuam passando sem mudança).
18. O Sócio com cadastro de sócio inativo continua sem dado e vê a tela de sem escopo (se a proposta for aprovada).

Gerais:

19. QA-02 sem mudança: no mês fechado o botão some e a frase continua.
20. Seeds e testes com nomes fictícios (RAT-D019).
21. Nenhuma migration aplicada no banco hospedado; nada publicado; nenhum commit sem pedido.
22. Suítes completas (Vitest, tipos, pgTAP em banco limpo) passam e o resultado fica registrado.

---

## 11. Riscos

| Risco | Severidade | Mitigação |
|---|---|---|
| Implementar a mudança 1 com uma regra de época escolhida pelo time, sem resposta | Alta | Bloqueio no topo; passo 0 exige P-A, P-B, P-C. |
| Publicar com só três das quatro mudanças | Alta | Resposta 8 e seção 7, item 1. |
| Redefinir `can_read_business()` abrir ao Sócio algo além do Visualizador | Alta | A função é a mesma regra para os dois; a matriz pgTAP compara Sócio e Visualizador lado a lado. |
| Sócio ganhar escrita por engano em alguma ação | Alta | Nenhuma função de escrita muda; pgTAP e testes de Server Action com o Sócio recusado. |
| Sócio ler comprovantes e documentos de clientes sem o responsável perceber | Média | Explicitado na seção 5.4; é o que o Visualizador lê hoje. |
| "Hoje" calculado no fuso do servidor (Render, Virginia) ou pré-renderizado | Média | Usar `civilDateParts` e a regra do Next 16 para horário atual; critério 9. |
| Atraso aparecer para cliente inativo e confundir | Baixa | Proposta explícita na seção 5.2; o responsável pode recusar. |
| Carga inicial do histórico (mudança 1) errar valores passados | Média | Depende de P-C; teste da carga em banco local antes de qualquer aplicação hospedada. |
| Gatilho novo da mudança 1 repetir o problema de SEG-RV-01 | Média | Seção 8: sem gatilho adiado `SECURITY DEFINER` sem nova revisão. |
| Suíte pgTAP falhar por banco local populado e ser ignorada | Média | Rodar em banco limpo; seção 7, item 3. |

Rollback, enquanto nada for aplicado no hospedado: reverter o código no repositório e recriar o banco local. A redefinição de `can_read_business()` volta com uma migration que restaura a definição anterior.

---

## 12. Decisões

### DECISÃO OFICIAL EXISTENTE

RAT-D001, D002, D003, D006, D009, D010, D011 (Sócio com login próprio; o que ele vê era P-02b), D012, D015, D017, D019, D020, D021, D022, D023 (leitura sem máscara), D025 (mensalidade editável, maior que zero). Este plano não revoga nem revisa nenhuma.

### RESPOSTA DO RESPONSÁVEL (23/12/2026, não é RAT)

As oito respostas da seção 3.

### PROPOSTA

- Histórico de mensalidade só de inclusão, gravado por `save_client` (forma final depende de P-A).
- Atraso = Pendente ou Parcial e hoje (Brasília) posterior à data de vencimento; no dia, não; sem dia, não; só no quadro de vencimentos; cliente inativo sem exceção.
- Mês curto: último dia do mês; coluna Dia inalterada; mesma data no formulário de lançamento.
- Sócio: redefinir `can_read_business()` incluindo Sócio ativo com cadastro de sócio ativo; menu e telas iguais ao Visualizador; comprovante só leitura; Sócio com cadastro inativo sem dado.
- Atualizar comentários de `can_read_business()` e de `clients.due_day` na migration da mudança 4.
- Implementar 2, 3 e 4 antes de 1, sem publicar até 1 estar pronta.

### DECISÃO PENDENTE

**P-A, P-B e P-C foram respondidas em 23/12/2026** (seção 3, itens 9 a 11). Não são RAT.

**Não bloqueiam (há proposta; o responsável pode recusar na aprovação):**

- No próprio dia do vencimento: respondido no item 12. O aviso começa no dia seguinte.
- Cliente inativo: respondido no item 13. Não mostra o aviso de atraso.
- Sócio inativo: respondido no item 14. Continua com a leitura do Visualizador.

---

Este documento é plano. Não aprova a si mesmo, não autoriza implementação, não autoriza migração no banco hospedado e não autoriza publicação.
