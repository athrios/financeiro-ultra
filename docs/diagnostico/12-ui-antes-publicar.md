# Especificação UI/UX — antes de publicar

Data: 23/12/2026. Agente: `design-ui-ux`.
Entrada: `10-plano-antes-publicar.md` (seção 3, itens 1–14; seções 5.2–5.4), telas atuais de competência, clientes e sócios, `05-ui-ux.md`.
Este arquivo é **especificação de tela**. Não aprova a própria entrega, não implementa, não cria migration, não altera o Brain, não altera `11-Decisoes.md` e não autoriza publicação.

---

## Como ler

- **Fato** — o que a tela mostra hoje (antes destas mudanças).
- **Mudança** — o que passa a ser diferente.
- **Sem mudança** — o que não muda, explicitado para evitar dúvida.
- **DECISÃO PENDENTE** — a tela não escolhe. Nenhuma frase é inventada.

Papéis usados nas tabelas: **Admin** = Administrador, **Op** = Operador, **Vis** = Visualizador, **Sócio** = papel PARTNER.

---

## 1. Quadro de vencimentos — status com a mensalidade da época

### 1.1 Fato atual

A coluna **Status** no quadro de vencimentos de `/competencias/[id]` chama `paymentStatus(confirmedReceiptCents(receipts, row.clientId), parseMoney(row.monthlyValue))`, onde `row.monthlyValue` é o valor atual do cliente. Mudar a mensalidade hoje altera o rótulo de qualquer mês passado.

### 1.2 O que muda na tela

A coluna **Status** passa a comparar o recebido com a mensalidade **da época daquele mês**, conforme as respostas do responsável (plano, seção 3, itens 9–11):

- Vale a mensalidade do **primeiro dia do mês** da competência.
- Mudança no meio do mês não altera o rótulo do mês corrente: o valor novo vale a partir do próximo mês.
- Meses e clientes sem histórico de mensalidade usam o valor atual **no momento em que a funcionalidade entrar**. Meses anteriores ficam com esse valor. A partir daí, o histórico passa a valer.

O rótulo continua calculado na hora, sem gravação de status. Os rótulos possíveis continuam sendo **Pendente**, **Parcial** e **Liquidado** — sem nome novo.

### 1.3 O que não muda

- Os selos `PaymentStatusBadge` atuais (`Pendente`, `Parcial`, `Liquidado`) não mudam de nome, ícone nem variante.
- A lógica de `paymentStatus` em si (recebido ≤ 0 → Pendente; recebido < mensalidade → Parcial; ≥ → Liquidado) não muda.
- Nenhum valor gravado de recebimento, parcela, obrigação ou divisão é alterado.
- O formulário de cliente existente não ganha campo novo visível ao usuário para registrar o histórico de mensalidade. A mudança de mensalidade continua sendo feita pelo campo **Mensalidade padrão** já existente, sem diálogo adicional.

> **Dependência de modelagem:** a tela desta mudança depende do dado persistente a ser definido por `modelagem-dados`. O desenvolvedor não implementa esta parte antes da modelagem estar aprovada.

---

## 2. Aviso de atraso no quadro de vencimentos

### 2.1 Fato atual

Não existe nenhum texto, selo ou cálculo de atraso em nenhuma tela. A coluna Status mostra só Pendente, Parcial ou Liquidado.

### 2.2 O que muda na tela

Quando a data de vencimento **passou** e o status é Pendente ou Parcial, a célula **Status** passa a exibir um selo adicional **"Atrasado"** ao lado do selo existente.

#### Regras visuais do aviso de atraso

| Situação | O que aparece na célula Status |
|---|---|
| Pendente ou Parcial, data já passou (hoje posterior ao vencimento) | Selo do status + selo **Atrasado** |
| Pendente ou Parcial, hoje é o próprio dia do vencimento | Só o selo do status. **Sem aviso de atraso** |
| Pendente ou Parcial, data futura | Só o selo do status |
| Liquidado, qualquer data | Só o selo **Liquidado**. Nunca mostra atraso |
| Sem dia de vencimento | Sem data, sem atraso (o cliente nem entra no quadro) |
| **Cliente inativo**, qualquer status | Sem aviso de atraso. Só o selo do status |

#### Selo "Atrasado"

- Variante: `destructive` (vermelho), que já existe no sistema de badges.
- Ícone: `alert-circle` (Lucide), `aria-hidden="true"`.
- Texto visível: **Atrasado**.
- Posição: imediatamente após o selo do status, na mesma célula, em linha (`inline-flex gap-1 flex-wrap`).
- O texto do status (Pendente / Parcial) **não muda** de rótulo. O atraso é comunicado pelo segundo selo, não pela mudança do primeiro.

#### O que o atraso não faz

- Não impede o lançamento.
- Não bloqueia nenhuma ação.
- Não muda cor da linha.
- Não cria multa, juros nem status gravado.
- Não aparece na lista `/competencias`, no formulário de lançamento, na ficha do recebimento nem no Dashboard.

#### Quem vê o aviso

Todos os papéis que veem o quadro de vencimentos: Admin, Op, Vis e, após a mudança 4, o Sócio.

#### Cálculo

Função pura nova no domínio, sem gravação. Exemplo de assinatura:
```
isOverdue(status: PaymentStatus, dueDate: string | null, today: string): boolean
```
- `today` vem de `civilDateParts` (fuso `America/Sao_Paulo`), não do relógio do navegador nem de pré-renderização.
- Retorna `true` somente se: `status !== "SETTLED"`, `dueDate !== null`, e `today > dueDate` (comparação de strings ISO).
- O desenvolvedor segue a regra do Next 16 para horário atual para garantir que `today` não seja pré-renderizado.

#### Dependência da mudança 1

O aviso usa o status calculado. Enquanto a mudança 1 não estiver implementada, o status usa a mensalidade atual. Quando a mudança 1 entrar, o aviso passa a usar o status da época automaticamente, sem nova alteração de tela.

### 2.3 Acessibilidade

- O segundo selo tem texto visível **Atrasado**; não depende só da cor vermelha.
- Leitores de tela lerão, por exemplo: "Pendente — Atrasado". A ordem dos selos é visual e acessível.
- A célula não usa `aria-label` adicional; os dois selos consecutivos são suficientes.
- Célula Status quando há atraso: `<td class="py-2"><PaymentStatusBadge /> <OverdueBadge /></td>`.

### 2.4 O que não muda

- Os selos do status (Pendente, Parcial, Liquidado) continuam iguais.
- A caption da tabela de vencimentos pode ser atualizada para mencionar o aviso, mas o texto exato fica com o desenvolvedor dentro da especificação de acessibilidade do `05-ui-ux.md`.
- O lançamento de recebimento continua liberado independentemente do aviso.

---

## 3. Mês curto — último dia do mês

### 3.1 Fato atual

`dueDateInMonth` devolve `null` quando o dia cadastrado não cabe no mês. A célula **Data** fica vazia. A coluna **Dia** mostra o inteiro gravado (ex.: 31).

### 3.2 O que muda na tela

#### Quadro de vencimentos (`/competencias/[id]`)

| Coluna | Antes | Depois |
|---|---|---|
| **Dia** | O inteiro gravado (ex.: 31) | **Sem mudança.** Continua mostrando o inteiro gravado |
| **Data** | Vazia quando o dia não cabe | Passa a mostrar o **último dia do mês** (`dd/mm/aaaa`). Ex.: dia 31 em abril → `30/04/2027`; dia 30 em fevereiro → `28/02/2027`; dia 29 em fevereiro de 2028 → `29/02/2028` |

A célula Data deixa de ficar vazia para clientes com dia que não cabe. O inteiro da coluna Dia não muda.

Não há texto extra na célula Data ("último dia", "ajustado" ou similar). A data já é a informação. Se o designer quiser adicionar uma marca discreta mais tarde, isso é decisão de UX futura, não deste plano.

#### Formulário de lançamento (`/recebimentos/novo`)

A linha de leitura "Dia de vencimento: {dia} ({data})" passa a mostrar a data ajustada quando o dia não cabe no mês.
- Antes: dia 30 em fevereiro mostrava "Dia de vencimento: 30 (data não disponível neste mês)" ou similar (ou só o inteiro, dependendo da implementação atual).
- Depois: "Dia de vencimento: 30 (28/02/2027)".
- O formulário **não avisa** que o dia foi ajustado. A data já comunica.

#### Caption da tabela de vencimentos (acessibilidade)

O texto do caption oculto passa de:
> "Dias de vencimento no mês. A data só aparece quando o dia cabe no mês."

Para:
> "Dias de vencimento no mês. Quando o dia não cabe no mês, a data mostra o último dia do mês."

Isso mantém a semântica correta para leitores de tela.

#### Atraso com mês curto

O cálculo de atraso (mudança 2) usa a data ajustada. Exemplo: dia 30 em fevereiro de 2027 → data = `2027-02-28`; fica atrasado a partir de `2027-03-01`.

### 3.3 Detalhe do cliente (`/clientes/[id]`)

O campo **Dia de vencimento** continua mostrando o inteiro gravado (ex.: 31), sem qualquer ajuste.
Sem mudança.

### 3.4 O que não muda

- O banco não muda o valor de `clients.due_day`. O inteiro gravado continua 1–31.
- O formulário de cliente não avisa sobre fevereiro nem sugere o último dia do mês.
- Lançamento, `dateBelongsToMonth` e demais cálculos de competência não mudam.

---

## 4. Papel Sócio — leitura igual ao Visualizador

### 4.1 Fato atual

O papel PARTNER (Sócio), ao entrar no sistema, cai em `PartnerNoScopeState` ("Acesso de sócio ainda não disponível"), sem menu, sem dados, sem nenhuma tela de conteúdo.

### 4.2 O que muda

O Sócio com **cadastro de sócio ativo** passa a entrar no shell completo com o mesmo menu e as mesmas telas do Visualizador, incluindo o caso em que o **cadastro do sócio estiver inativo** (resposta 14 do plano).

> **Resposta do responsável (plano, item 14):** se o cadastro do sócio estiver inativo e o login continuar ativo, o Sócio continua vendo o mesmo que o Visualizador, só leitura.

#### 4.2.1 Shell e menu

| Elemento | Visualizador | Sócio (após a mudança) |
|---|---|---|
| Shell com menu lateral | Sim | **Sim** |
| `displayName` | Nome ou e-mail | Nome ou e-mail (sem mudança) |
| `roleText` | "Visualizador" | "Sócio" (rótulo atual, sem o nome do sócio vinculado — `userRoleLabel("PARTNER")`) |
| Itens no menu | Dashboard, Competências, Recebimentos, Clientes, Pendências (Em breve), Apuração (Em breve), Compensações (Em breve) | **Exatamente os mesmos** |
| Itens ocultos para o Sócio | Sócios, Importar comprovantes, Usuários, Apelidos, Parâmetros | **Sem mudança** — permanecem ocultos |

A mudança em `navigation.ts`: os itens com `ALL_BUT_PARTNER` passam a incluir `PARTNER`. Os itens com `OPERATIONAL`, `READ_CADASTRO` e `ADMIN_ONLY` **não mudam**.

#### 4.2.2 O que o Sócio passa a ver (igual ao Visualizador)

| Tela / dado | Sócio vê? | Observação |
|---|---|---|
| `/competencias` — lista | Sim | Idêntica ao Visualizador |
| `/competencias/[id]` — detalhe | Sim | Sem botão Lançar recebimento, sem botão Gravar a divisão |
| Quadro de vencimentos (incluindo mudanças 1, 2 e 3) | Sim | Com selo de atraso quando aplicável |
| `/recebimentos` — lista | Sim | Sem coluna Recebedor (igual ao Visualizador) |
| `/recebimentos/[id]` — detalhe | Sim | Sem linha Recebedor, sem bloco Reembolso, sem botão Marcar como estornado |
| `/recebimentos/novo` | Sem permissão | `ForbiddenState`, igual ao Visualizador |
| `/clientes` — lista | Sim | |
| `/clientes/[id]` — detalhe | Sim | Nomes dos sócios **sem link** (igual ao Visualizador); só apelidos ativos |
| `/clientes/novo`, `/clientes/[id]/editar` | Sem permissão | `ForbiddenState` |
| Comprovantes (URL assinada) | Sim, leitura | Igual ao Visualizador. `PARTNER` entra em `PROOF_READ_ROLES` |
| Envio de comprovante | Sem permissão | `PARTNER` **não entra** em `PROOF_UPLOAD_ROLES` |
| `/configuracoes/socios` e subpáginas | Sem permissão | O Visualizador também não acessa |
| `/configuracoes/aliases` | Sem permissão | Igual ao Visualizador |
| Auditoria, perfis de outras pessoas | Não | Igual ao Visualizador |

#### 4.2.3 O que o Sócio não vê e não pode (igual ao Visualizador)

- **Botão Lançar recebimento**: ausente, como para o Visualizador.
- **Botão Gravar a divisão**: ausente.
- **Botão Marcar como estornado**: ausente.
- **Coluna Recebedor** na lista de recebimentos: ausente.
- **Linha Recebedor** no detalhe do recebimento: ausente.
- **Bloco Reembolso** no detalhe do recebimento: ausente.
- **Nomes dos sócios com link** no detalhe do cliente: sem link (texto simples), igual ao Visualizador.
- **Apelidos inativos** do cliente: ocultos, igual ao Visualizador.
- Recebedores, Pix, contas, variações de nome, apelidos de sócio, auditoria.

#### 4.2.4 Sócio com cadastro de sócio inativo

Quando o cadastro do sócio estiver **inativo** mas o login continuar ativo, o Sócio continua vendo o mesmo que o Visualizador (resposta 14 do plano). O `PartnerNoScopeState` passa a ser usado **somente** para o Sócio cujo `private.current_partner_id()` é nulo (ex.: cadastro não encontrado, perfil sem `partner_id` válido). O rótulo e o texto do componente `PartnerNoScopeState` não mudam.

> **Nota para o desenvolvedor:** a distinção entre "sócio com cadastro ativo", "sócio com cadastro inativo mas login ativo" e "sócio sem cadastro associado" é feita na camada de autorização (`layout.tsx`). O design especifica que os dois primeiros casos entram no shell completo com o menu do Visualizador. O terceiro caso permanece em `PartnerNoScopeState`. A forma de detectar cada caso fica com o desenvolvedor.

#### 4.2.5 O Visualizador não ganha nada novo

A mudança 4 **não amplia** o que o Visualizador vê. Nenhuma tela, dado ou permissão é acrescentada ao Visualizador. Os testes pgTAP do Visualizador de 16/12/2026 continuam passando sem alteração.

### 4.3 Texto do `PartnerNoScopeState`

O componente não muda de texto nem de tom. Fica reservado para o caso residual descrito em 4.2.4.

Fato atual do texto:
> "Sua conta está ativa e vinculada a um cadastro de sócio, mas as informações disponíveis para sócios ainda estão sendo definidas. Quando forem liberadas, você as verá aqui."

Sem mudança no texto. O desenvolvedor pode propor atualizar o texto para refletir o novo escopo (ex.: ao entrar com o menu, o texto do componente já não se aplica ao fluxo principal). Essa decisão de redação é do desenvolvedor ou do responsável, e não do designer.

### 4.4 Acessibilidade

- O rótulo do papel no shell ("Sócio") já é o `userRoleLabel("PARTNER")` existente. Sem nova string.
- A tela de sem permissão (`ForbiddenState`) e o `PartnerNoScopeState` mantêm seus rótulos e textos.
- O Sócio usa exatamente os mesmos componentes, hierarquias e estados do Visualizador. Nenhum ramo novo de acessibilidade.

---

## 5. Mês com divisão gravada (QA-02)

### Sem mudança

A especificação original de `05-ui-ux.md` (seção 4, estado "Já não aceita lançamento") permanece integralmente:
- O botão **Lançar recebimento** fica **oculto** (não desabilitado, não vermelho) para Admin e Op no mês com divisão gravada.
- A frase **"Esta competência já não aceita lançamento."** permanece visível para Admin e Op, como hoje (linha 83 do `page.tsx` atual, dentro do bloco `canOperate && !open`).
- O Visualizador e o Sócio (após a mudança 4) **não veem** esse elemento: o bloco é renderizado só para `canOperate`.

Resposta 1 do responsável (plano, seção 3): "manter como está". Esta especificação não redesenha nada neste estado.

---

## 6. Resumo por tela — o que muda e o que não muda

### 6.1 `/competencias/[id]` — detalhe da competência

#### Bloco Vencimento

| Elemento | Antes | Depois |
|---|---|---|
| Coluna Dia | Inteiro gravado | Sem mudança |
| Coluna Data — dia cabe no mês | Data civil | Sem mudança |
| Coluna Data — dia não cabe no mês | Vazia | **Último dia do mês** (`dd/mm/aaaa`) |
| Caption da tabela | "A data só aparece quando o dia cabe no mês." | "Quando o dia não cabe no mês, a data mostra o último dia do mês." |
| Coluna Status — cálculo | Mensalidade atual | **Mensalidade da época** (mudança 1, após modelagem) |
| Coluna Status — selo de atraso | Ausente | **Selo "Atrasado"** quando dia passou e status ≠ Liquidado, cliente ativo |
| Aviso de atraso para cliente inativo | — | **Sem aviso** |
| Aviso de atraso no próprio dia do vencimento | — | **Sem aviso** |

#### Ações do cabeçalho

| Papel | Mês aberto | Mês com divisão gravada |
|---|---|---|
| Admin | Lançar recebimento + Gravar a divisão | "Esta competência já não aceita lançamento." |
| Op | Lançar recebimento | "Esta competência já não aceita lançamento." |
| Vis | Nenhuma ação | Sem mudança |
| **Sócio** | **Nenhuma ação** (igual ao Vis) | Sem mudança |

#### Bloco Recebimentos deste mês

| Elemento | Vis | Sócio (após a mudança) |
|---|---|---|
| Coluna Recebedor | Ausente | **Ausente** (igual ao Vis) |
| Resto da tabela | Normal | **Igual ao Vis** |

### 6.2 `/recebimentos/[id]` — detalhe do recebimento

| Elemento | Sócio (antes) | Sócio (após a mudança) |
|---|---|---|
| Acesso à página | Sem permissão (sem escopo) | **Leitura igual ao Vis** |
| Linha Recebedor | — | **Ausente** (igual ao Vis) |
| Bloco Reembolso | — | **Ausente** (igual ao Vis) |
| Botão Marcar como estornado | — | **Ausente** (igual ao Vis) |

### 6.3 `/recebimentos/novo` — formulário de lançamento

| Elemento | Antes | Depois |
|---|---|---|
| Texto "Dia de vencimento: {dia} ({data})" | Data vazia quando dia não cabe | **Data = último dia do mês** |
| Aviso de atraso nesta tela | Nunca existiu | **Continua ausente** |
| Acesso para Sócio | Sem escopo | **Sem permissão** (`ForbiddenState`, igual ao Vis) |

### 6.4 `/clientes/[id]` — detalhe do cliente

| Elemento | Sócio (antes) | Sócio (após a mudança) |
|---|---|---|
| Acesso à página | Sem escopo | **Leitura igual ao Vis** |
| Nomes dos sócios | — | **Texto simples, sem link** (igual ao Vis) |
| Apelidos inativos | — | **Ocultos** (igual ao Vis) |
| Botão Editar | — | **Ausente** (igual ao Vis) |
| Campo Dia de vencimento | — | **Visível, só leitura** (igual ao Vis) |

### 6.5 `/configuracoes/socios` e subpáginas

Sem mudança para o Sócio: continua sem acesso, igual ao Visualizador.

### 6.6 Shell e menu

| Elemento | Sócio (antes) | Sócio (após a mudança) |
|---|---|---|
| Shell | Mínimo, sem menu | **Shell completo, com menu** |
| Itens do menu | Nenhum | **Idêntico ao Visualizador** |
| `roleText` | "Sócio" (já era) | "Sócio" — sem mudança no rótulo |
| `PartnerNoScopeState` | Para todos os Sócios | **Apenas para Sócio sem cadastro associado** |

---

## 7. Estados relevantes das telas afetadas

| Estado | Tela | O que a pessoa vê |
|---|---|---|
| **Atraso** | Quadro de vencimentos | Dois selos lado a lado: `PaymentStatusBadge` + `OverdueBadge` ("Atrasado", variante `destructive`) |
| **Sem atraso, dia não cabe** | Quadro de vencimentos | Data = último dia do mês. Sem nenhum aviso extra |
| **Sócio com cadastro ativo** | Qualquer tela | Shell completo, menu do Visualizador, sem ações de escrita |
| **Sócio com cadastro inativo (login ativo)** | Qualquer tela | Shell completo, menu do Visualizador, sem ações de escrita (resposta 14) |
| **Sócio sem cadastro associado** | Qualquer tela | `PartnerNoScopeState` (igual ao atual) |
| **Mês com divisão gravada** | `/competencias/[id]` | Sem mudança: botão oculto, frase para Admin e Op |
| **Cliente inativo no quadro** | Coluna Status | Só o selo do status, sem aviso de atraso |

---

## 8. Componentes

### 8.1 Reutilizar sem alteração

| Componente | Uso nestas mudanças |
|---|---|
| `PaymentStatusBadge` | Continua como está; recebe variante conforme o status calculado |
| `ContentSkeleton`, `ErrorPanel`, `EmptyState` | Estados de carregamento e erro, sem alteração |
| `ForbiddenState` | Sócio em rotas de escrita (igual ao Visualizador) |
| `PartnerNoScopeState` | Sócio sem cadastro associado (caso residual) |
| `AppShell`, `MinimalShell` | O Sócio passa do `MinimalShell` para o `AppShell` |
| `Badge` (variante `destructive`) | Já existe; usada no novo selo de atraso |

### 8.2 Componente novo — `OverdueBadge`

Novo componente, sem nova família visual. Composição:

```
<Badge variant="destructive">
  <AlertCircle aria-hidden="true" />
  Atrasado
</Badge>
```

- Variante `destructive` já existe em `src/components/ui/badge.tsx`.
- Ícone `AlertCircle` do Lucide.
- Texto visível: **Atrasado**.
- Renderizado apenas quando `isOverdue(status, dueDate, today)` retorna `true`.
- Sempre ao lado do `PaymentStatusBadge`, nunca sozinho.

### 8.3 Função de domínio nova — `isOverdue`

Função pura, sem efeito colateral, em `src/domain/competencias/payment-status.ts`:

```
isOverdue(status: PaymentStatus, dueDate: string | null, today: string): boolean
```

- Retorna `true` somente se `status !== "SETTLED"`, `dueDate !== null`, e `today > dueDate` (string ISO).
- `today` é o dia civil de Brasília fornecido pelo chamador (nunca calculado dentro da função).
- O "hoje" na página é obtido de `civilDateParts(new Date())` conforme a regra do Next 16 para valores dinâmicos.

### 8.4 Alteração em `dueDateInMonth`

Passagem de `null` para o último dia do mês quando `dueDay > lastDayOfMonth`:

```
// antes: return null;
// depois:
return `${padded year}-${padded month}-${padded lastDay}`;
```

O desenvolvedor implementa dentro do arquivo `calendar.ts` já existente.

---

## 9. Responsividade

| Elemento | Desktop / tablet | Celular |
|---|---|---|
| Selos Pendente + Atrasado | Lado a lado, sem quebra | `flex-wrap` — Atrasado pode cair na linha seguinte se não houver espaço |
| Coluna Data (mês curto) | Data preenchida | Data preenchida, sem mudança no layout |
| Shell do Sócio | Igual ao do Visualizador | Igual ao do Visualizador |

---

## 10. Acessibilidade — resumo das mudanças

- Dois selos consecutivos na coluna Status são lidos em sequência: "Pendente — Atrasado". Nenhum texto alternativo adicional é necessário.
- O atraso não é comunicado **somente pela cor vermelha**: o texto "Atrasado" é visível.
- O caption da tabela de vencimentos descreve o comportamento do mês curto.
- O Sócio usa exatamente os mesmos componentes, `aria-*` e hierarquias de heading do Visualizador.
- Célula Data com o último dia: texto preenchido e lido normalmente. Sem `aria-label` adicional.
- Nenhuma nova interação de foco, atalho ou tecla.

---

## 11. Critérios UI/UX verificáveis

Estes critérios são para o QA validar a conformidade de tela com esta especificação.

**Mudança 1 — Status da época:**
1. Mudar a mensalidade de um cliente não muda o rótulo (Pendente/Parcial/Liquidado) de um mês anterior cujo "primeiro dia do mês" já tinha mensalidade registrada.
2. Mês e cliente sem histórico: o rótulo usa a mensalidade corrente no dia da implantação.
3. Os selos `PaymentStatusBadge` não mudaram de nome, ícone nem variante.

**Mudança 2 — Aviso de atraso:**
4. Cliente com status Pendente ou Parcial e data de vencimento **anterior** a hoje mostra dois selos: o do status e "Atrasado" (vermelho).
5. No próprio dia do vencimento, **não** aparece o selo "Atrasado".
6. Clientes com status Liquidado **não** mostram "Atrasado" em hipótese alguma.
7. Clientes inativos no quadro **não** mostram "Atrasado".
8. O lançamento de recebimento continua possível com ou sem o aviso de atraso.
9. O aviso não aparece em `/competencias` (lista), em `/recebimentos/novo`, em `/recebimentos/[id]`, nem no Dashboard.
10. O texto "Atrasado" é visível (não só a cor vermelha).

**Mudança 3 — Mês curto:**
11. Dia 31 em abril mostra `30/04/aaaa` na coluna Data; dia 30 em fevereiro mostra `28/02/aaaa` (ou `29/02` em ano bissexto); dia 29 em fevereiro não bissexto mostra `28/02/aaaa`.
12. A coluna Dia continua mostrando o inteiro gravado (31, 30, 29) sem ajuste.
13. O campo Dia de vencimento no detalhe do cliente continua mostrando o inteiro gravado.
14. O formulário de lançamento mostra a data ajustada (último dia do mês) quando o dia não cabe.

**Mudança 4 — Sócio com leitura do Visualizador:**
15. O Sócio com cadastro de sócio ativo entra no shell completo com o menu lateral.
16. O Sócio com cadastro de sócio **inativo** (mas login ativo) entra no shell completo com o menu lateral.
17. O Sócio sem cadastro associado vê `PartnerNoScopeState`.
18. O menu do Sócio tem exatamente os mesmos itens do Visualizador, nem mais nem menos.
19. Nenhuma tela acessível ao Sócio mostra: botão Lançar recebimento, Gravar a divisão, Marcar como estornado, Editar cliente, coluna Recebedor, bloco Reembolso.
20. As rotas de escrita (`/recebimentos/novo`, `/clientes/novo`, `/clientes/[id]/editar`) mostram `ForbiddenState` para o Sócio, igual ao Visualizador.
21. O Visualizador não ganhou nenhuma leitura nova (os testes pgTAP do Visualizador de 16/12/2026 continuam passando).

**Mês com divisão gravada (QA-02):**
22. No mês com divisão gravada, o botão Lançar recebimento está **ausente** (não desabilitado) para Admin e Op, e a frase "Esta competência já não aceita lançamento." está visível.
23. Visualizador e Sócio não veem esse elemento.

**Geral:**
24. Nenhum texto de tela mostra nome real de pessoa, e-mail real ou dado sensível nos exemplos.
25. A mudança no rótulo do papel Sócio no shell: continua "Sócio", sem o nome do sócio vinculado.

---

## DECISÃO PENDENTE

Nenhuma encontrada neste escopo. Todas as perguntas de interface que bloqueavam a especificação foram respondidas pelo responsável em 23/12/2026 (plano, seção 3, itens 1–14). Em particular:

- Item 12: no próprio dia do vencimento não há atraso. ✓
- Item 13: cliente inativo não mostra atraso. ✓
- Item 14: Sócio com cadastro inativo continua com leitura do Visualizador. ✓

Pontos que **não são desta tela** e permanecem em aberto no plano ou no Brain:
- A forma exata do dado persistente da mudança 1 (histórico de mensalidade) — fica com `modelagem-dados`.
- O texto exato do aviso de atraso em leitor de tela já é coberto pela composição dos dois selos; não há frase adicional pendente.
- O texto do `PartnerNoScopeState` para o caso residual: o desenvolvedor pode propor atualização, mas não é decisão desta especificação.

---

Este documento não aprova a própria entrega. A validação de conformidade é responsabilidade do `qa`.
