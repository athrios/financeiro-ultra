# Parecer de segurança — erros e Apelidos passam a dizer "conta"

Parecer independente do agente `seguranca` em 23/12/2026. Somente leitura de código. Não corrige código, não aplica migration, não lê `.acessos/`, não conecta no banco hospedado, não publica e não roda `db reset`. Não autoriza migration hospedada nem publicação.

Escopo: a segunda rodada de rótulos, aprovada pelo responsável em 23/12/2026. As mensagens de erro e de validação passam a dizer "conta". A página Apelidos também troca "recebedor" por "conta". O cadastro continua o da RAT-D023: cada sócio pode ter vários recebedores, cada um com titular, Pix e contas bancárias. RAT-D017 e RAT-D023 não mudam. A ideia "um sócio, uma pessoa, várias contas" não foi implementada e não entra neste parecer.

Fontes: Brain (`00-MOC.md`, `10-Seguranca-e-Auditoria.md`, `11-Decisoes.md`); parecer anterior `docs/diagnostico/17-seguranca-contas-socio.md`; diff real contra `HEAD` (`6f48f95`, CAD-001) dos arquivos desta rodada e dos caminhos de autorização, Apelidos, recebimento e competência; políticas e funções já versionadas; testes lidos como especificação. Esta revisão não reexecutou pgTAP, Vitest, e2e nem o navegador.

O working tree mistura esta troca com entregas anteriores ainda não commitadas (competências, leitura do Operador, leitura do Sócio, mensalidade da época). O diff contra `HEAD` em `schemas.ts` **não** é só rótulo: o mesmo arquivo já trazia o dia de vencimento. Abaixo, o que pertence a esta troca e o que já estava no tree.

Achados anteriores ainda abertos por decisão do responsável: QA-02, SEG-CR-01, SEG-RV-01, SEG-AP-01 a SEG-AP-04, SEG-CT-02, SEG-CT-03. Esta troca não os agrava (seção própria). SEG-CT-01, do parecer 17, fica atendido nesta rodada: as frases visíveis de erro e de validação passaram a dizer "conta".

## Veredito

A troca aprovada é de texto visível. Rotas `/recebedores`, tabelas, funções, campos ocultos, chaves de aviso (`recebedor-*`), o parâmetro `?recebedores=` e o parâmetro `?tipo=` de Apelidos permanecem. Hints (`IDENTIFIER_TAKEN`, `RECEIVERS_CHANGED`, `RECEIVER_PARTNER_IMMUTABLE` e os demais) permanecem. A escrita de cadastro continua só no Administrador: `authorizeAdmin()` na ação, `private.require_admin()` no banco. Operador, Visualizador e Sócio não ganharam escrita nesta troca.

A página Apelidos continua só leitura. Esta troca de rótulo não altera guarda, menu, RLS nem `search_aliases`. No tree atual, a leitura de Apelidos já inclui o Operador, pela entrega anterior da leitura do Operador (`READ_CADASTRO`, `guardPage`, `can_operate()`). Visualizador e Sócio continuam sem a lista. Essa leitura do Operador não nasceu nesta rodada.

Não há achado **alto** ou **crítico**. **BLOQUEIA RELEASE: NÃO.**

Este parecer **não** autoriza aplicar migration no banco hospedado nem publicar.

## Diff real

Arquivos da lista, conferidos no diff contra `HEAD`:

| Arquivo | O que o diff mostra |
|---|---|
| `src/lib/cadastro-errors.ts` | Frases visíveis de recebedor passam a "conta". Hints, SQLSTATE, parse do `detail` e `details` iguais. Comentários internos ainda dizem "recebedor" |
| `src/domain/cadastros/schemas.ts` | Três mensagens de validação: "Identificador de conta inválido.", "Escolha o sócio da conta.", "Identificador da conta inválido." O restante do diff (`dueDay` no cliente) é da entrega anterior da mensalidade da época |
| `src/domain/cadastros/alias-view.ts` | Filtro "Variação do nome da conta"; aviso "(conta inativa)"; texto vazio "sócio, conta e cliente". `ALIASES_HREF`, `KIND_PARAMS` (`tipo=variacao`, `tipo=conta`), `receiverHref` e `ownerKind: "RECEIVER"` iguais |
| `src/lib/cadastro-errors.test.ts` | Expectativas das frases novas. Nomes fictícios iguais |
| `src/server/receivers/receivers.test.ts` | Expectativas das frases novas |
| `src/app/(app)/configuracoes/socios/[id]/recebedores/actions.test.ts` | Expectativas das frases novas. Rotas e chaves `aviso=recebedor-*` iguais |
| `src/app/(app)/configuracoes/socios/actions.test.ts` | Expectativa de `RECEIVERS_CHANGED` com "contas" |
| `src/domain/cadastros/alias-view.test.ts` | Rótulos novos. Link do dono continua `/configuracoes/socios/{id}/recebedores/{id}` |
| `src/domain/cadastros/schemas.test.ts` | "Escolha o sócio da conta." O `dueDay: null` no resultado do cliente é da entrega anterior |
| `tests/e2e/cad-receivers.e2e.test.ts` | Textos visíveis novos. Matriz de acesso e recusa de ação iguais no código do teste |
| `tests/e2e/cad-aliases.e2e.test.ts` | "Variação do nome da conta" e "(conta inativa)". O teste de acesso (CA-20) não mudou nesta rodada |

Sem mudança neste recorte, conferido com `git diff HEAD` vazio ou arquivo ainda não versionado com o texto pedido:

- `src/app/(app)/configuracoes/socios/[id]/recebedores/actions.ts`
- `src/app/(app)/configuracoes/socios/actions.ts`
- `src/server/receivers/receivers.ts`
- `src/app/(app)/configuracoes/aliases/_components/aliases-list.tsx`
- `src/app/(app)/recebimentos/_components/receipt-form.tsx` (rótulo "Recebedor")
- `src/app/(app)/recebimentos/[id]/page.tsx` ("Recebedor:")
- `src/lib/competencia-errors.ts` ("Este recebedor está inativo." / "O sócio deste recebedor está inativo.")
- nenhuma migration nova para esta troca

`src/app/(app)/configuracoes/aliases/page.tsx` tem diff contra `HEAD` (`guardAdminPage` → `guardPage`). Esse diff é da leitura do Operador, já no tree antes desta rodada. Esta troca não editou a página.

## O que se sustenta

### 1. Autorização, RLS, rota, ação, identificador

- Pastas e URLs continuam `/configuracoes/socios/.../recebedores/...`. Não existe rota `/contas`.
- `receiverNewHref`, `receiverHref` e `receiversFilterHref` em `receiver-view.ts` geram os mesmos caminhos. O filtro continua `?recebedores=inativos` e `?recebedores=todos`.
- Apelidos continua em `/configuracoes/aliases`. O filtro de tipo continua `?tipo=variacao` e `?tipo=conta` (este último já era o parâmetro da conta bancária).
- Ações `saveReceiverAction` e `setReceiverActiveAction` chamam `authorizeAdmin()` antes de ler o formulário. Sem sessão: login. Sem Administrador: `FORBIDDEN`, sem RPC.
- Ações de sócio (`savePartnerAction`, `setPartnerActiveAction`) continuam em `authorizeAdmin()`.
- Funções `private.save_receiver` e `private.set_receiver_active` começam com `perform private.require_admin()`.
- Hints do banco não mudam. Só a frase em português muda.
- Chaves de aviso na URL continuam `recebedor-criado`, `recebedor-salvo`, `recebedor-inativado`, `recebedor-reativado`, `recebedor-ja-inativo`, `recebedor-ja-ativo`.
- Tabelas `receivers` / `receiver_identifiers`, RPCs e nomes de código (`receiver`, `ReceiversCard`, `confirmedReceiverIds`) permanecem. RAT-D017: o sistema mantém Recebedor no código e no banco.
- Campos do formulário iguais: `id`, `partnerId`, `expectedUpdatedAt`, `receiverId` no lançamento.

A troca de rótulo, isolada, não altera autorização, RLS, rota, ação nem identificador.

### 2. Mensagens novas e dado já mostrado

O comentário de `cadastro-errors.ts` permanece: a mensagem vem da tabela fixa; o `detail` só entra depois de validado; o banco só monta `detail` com dado de terceiro depois de `private.require_admin()`. As ações de recebedor só chegam a esse mapeamento depois de `authorizeAdmin()`.

Comparação com a frase antiga (mesmo `detail`, mesmos campos):

| Situação | Antes | Agora | Dado a mais? |
|---|---|---|---|
| `STALE_VERSION` na edição | "Este recebedor foi alterado…" | "Esta conta foi alterada…" | Não |
| Pix repetido | "…no recebedor {titular}, do sócio {nome}" | "…na conta {titular}, do sócio {nome}" | Não. Titular e sócio já iam na frase |
| Conta bancária repetida | "Esta conta já está cadastrada no recebedor …" | "Esta conta já está cadastrada na conta …" | Não. Continua sem repetir banco/agência/número nessa frase de salvamento |
| Reativar com Pix em uso | inclui a chave Pix e o titular | a mesma chave e o mesmo titular | Não. A chave já ia na frase antiga |
| Reativar com conta em uso | inclui banco, agência, número e titular | os mesmos valores | Não |
| `detail` malformado | "…em outro recebedor." | "…em outra conta." | Não. Sem nome, Pix ou conta |
| Validação de UUID / sócio | "recebedor" | "conta" | Não. Sem dado de cadastro |

`ADMIN_REQUIRED` continua "Você não tem permissão para fazer esta alteração.", sem `detail`. Operador que dispara a ação continua sem titular, Pix ou conta de terceiro nessa recusa.

Na reativação, a frase ainda mostra a chave Pix ou a conta bancária completa a quem já passou em `require_admin()`. Isso é o contrato anterior, não dado novo desta troca. RAT-D023: quem lê vê completo.

### 3. Recebimento e erros de competência

- Formulário: `Label` "Recebedor", `id="recebedor"`, `name="receiverId"`. A ajuda "A conta que recebeu…" já existia.
- Ficha: "Recebedor:" com link `/configuracoes/socios/${receipt.receiverPartnerId}/recebedores/${receipt.receiverId}`.
- Lista: coluna "Recebedor" e o mesmo caminho `/recebedores/`.
- `src/lib/competencia-errors.ts`: `RECEIVER_INACTIVE` = "Este recebedor está inativo."; `PARTNER_INACTIVE` no recebimento = "O sócio deste recebedor está inativo."

Lançamento e ficha continuam com "Recebedor". Os erros de competência não foram trocados.

### 4. Apelidos: só leitura; a troca não abre a página

A página não tem formulário de escrita. A lista só busca (`method="get"`). Não há Server Action de Apelidos.

No tree atual, conferido no código (não nesta rodada):

| Papel | Menu Apelidos | Página `/configuracoes/aliases` | `search_aliases` |
|---|---|---|---|
| Administrador | Sim (`READ_CADASTRO`) | Abre (`guardPage`) | Linhas, com `can_operate()` |
| Operador | Sim (`READ_CADASTRO`) | Abre (`guardPage`) | Linhas, com `can_operate()` (`20261216000200_operator_read.sql`) |
| Visualizador | Não | `guardPage` devolve "Sem permissão"; nenhuma leitura da lista | Vazio: `if not private.can_operate() then return` |
| Sócio (`PARTNER`) | Não | `guardPage` recusa pelo item de menu | Vazio, sem `can_operate()` |

A troca desta rodada em `alias-view.ts` só muda rótulo visível. `describeAliasOwner` continua apontando o recebedor para `/configuracoes/socios/{partnerId}/recebedores/{ownerId}`. Sem sócio na linha, o link continua `null`.

O e2e `cad-aliases.e2e.test.ts` ainda espera que o Operador receba "Sem permissão" e que o menu não tenha Apelidos (CA-20). Isso descreve a matriz antiga, anterior à leitura do Operador. Esta rodada não alterou esse teste de acesso; só os dois textos de rótulo. A divergência entre o e2e e o tree atual é da entrega da leitura do Operador, não desta troca de palavra. Esta revisão não reexecutou o e2e.

Comentários em `alias-view.ts` ("só Administrador") e em `searchAliases` ("Só o Administrador recebe linhas") descrevem a regra antiga. O código vigente da página e do SQL já segue `can_operate()`. Comentário desatualizado, sem abrir papel novo nesta rodada.

### 5. Segredos

Nos arquivos desta rodada: nenhum URL de projeto, ref do Supabase, chave, senha ou e-mail real. Testes seguem com nomes fictícios e Pix `@example.com` (RAT-D019). `.acessos/` não foi lido.

### 6. Papéis e escrita

| Papel | Erros de cadastro de conta | Apelidos | Escrita de recebedor |
|---|---|---|---|
| Administrador | Vê as frases novas ao salvar ou inativar | Lê | Sim: ação + `require_admin()` |
| Operador | Não grava; ação recusa antes do RPC | Lê no tree atual (entrega anterior) | Não |
| Visualizador | Sem cadastro de conta | Sem permissão; `search_aliases` vazio | Não |
| Sócio | Sem cadastro de conta | Sem o item de menu; `search_aliases` vazio | Não |

A troca de rótulo não inclui Operador, Visualizador nem Sócio em `authorizeAdmin` nem em `require_admin()`.

## Achados

Nenhum achado novo desta rodada. SEG-CT-01 deixa de valer: as frases visíveis de `cadastro-errors.ts` e de `schemas.ts` passaram a dizer "conta". Os testes da lista fixam as frases novas.

SEG-CT-02 e SEG-CT-03 continuam abertos, no mesmo estado.

### SEG-CT-02 · informativo (já aberto; esta rodada não agrava o acesso)

- **Evidência:** o cartão do sócio chama-se "Contas" e a coluna de banco/agência/conta também. Nesta rodada, a frase de conta bancária repetida passou de "Esta conta já está cadastrada no recebedor {titular}" para "Esta conta já está cadastrada na conta {titular}" (`cadastro-errors.ts`, linhas 366-367; teste em `cadastro-errors.test.ts` linha 335). Apelidos passou a dizer "(conta inativa)" no dono recebedor. O filtro distingue "Variação do nome da conta" e "Conta bancária".
- **Cenário:** o Administrador lê "conta" para o cadastro do recebedor e para a linha bancária. A inativação pelo botão "Inativar conta" continua agindo no recebedor inteiro.
- **Impacto:** clareza de rótulo. A ação no servidor não mudou. Sem escrita nova. Sem dado a mais na frase: o titular e o sócio já iam no texto antigo.
- **Correção recomendada:** decisão de produto, se o responsável quiser distinguir o cadastro (recebedor) da linha bancária. Fora desta revisão de segurança, salvo se a confusão passar a esconder o efeito da inativação.
- **Como validar:** salvar conta bancária repetida; a frase nomeia o titular dono; inativar pelo cartão; o diálogo nomeia o titular; o recebedor inteiro fica inativo.

### SEG-CT-03 · baixo (já aberto; esta rodada não mexe no cartão)

- **Evidência:** em `receivers-card.tsx`, o botão do cabeçalho "Nova conta" exige `canWrite && partner.active` (linha 52). No estado vazio, o link "Nova conta" exige só `partner.active && status !== "INACTIVE"` (linhas 82-87), sem `canWrite`. `/recebedores/novo` usa `guardAdminPage`. `saveReceiverAction` recusa quem não é Administrador.
- **Cenário:** Operador abre um sócio sem contas ativas no filtro padrão e clica "Nova conta". A página de cadastro recusa. POST direto na ação também recusa.
- **Impacto:** atalho de escrita visível para quem não grava. A barreira de servidor segura. Esta rodada não editou o cartão.
- **Correção recomendada:** no estado vazio, mostrar "Nova conta" só com `canWrite`, como no cabeçalho.
- **Como validar:** Operador no detalhe de sócio sem contas ativas: sem link "Nova conta". Administrador: o link permanece. Operador em `/configuracoes/socios/{id}/recebedores/novo`: "Sem permissão". `saveReceiverAction` como Operador: `FORBIDDEN`, sem RPC.

## Achados anteriores — agravamento

| ID | Esta troca agrava? | Motivo |
|---|---|---|
| QA-02 | Não | Não mexe em competência, mês fechado nem no botão de lançar. |
| SEG-CR-01 | Não | Não mexe em `competencies`, `competencies_guard` nem `record_division`. Nenhuma migration. |
| SEG-RV-01 | Não | Não mexe nas funções de conferência adiada nem nos gatilhos. |
| SEG-AP-01 | Não | Não mexe em `client_monthly_values`, `monthly_values_for_period` nem na matriz pgTAP desses objetos. |
| SEG-AP-02 | Não | Não mexe em `listDueDates` nem no quadro de vencimentos. |
| SEG-AP-03 | Não | Não mexe na rota de URL do comprovante. |
| SEG-AP-04 | Não | Não mexe na leitura do histórico de mensalidade. |
| SEG-CT-02 | Não no acesso nem no dado mostrado | A palavra "conta" passa a aparecer também no erro de conta bancária repetida e no aviso de Apelidos. Continua informativo. |
| SEG-CT-03 | Não | O cartão e o estado vazio não foram editados nesta rodada. |

Os nove continuam abertos, no mesmo estado de acesso, por decisão do responsável. SEG-CT-01 fica atendido.

## Controles pedidos nesta revisão

| Pergunta | Resultado |
|---|---|
| A troca é só texto visível? | Sim, no recorte aprovado. O diff contra `HEAD` em `schemas.ts` mistura o `dueDay` já existente no tree. |
| Autorização, RLS, rota, ação ou identificador mudou nesta troca? | Não |
| Rotas `/recebedores`, `?recebedores=` e `?tipo=` | Permanecem |
| Mensagens novas vazam dado além da frase antiga? | Não |
| Lançamento e ficha com "Recebedor" | Sim |
| `competencia-errors.ts` continua com "recebedor" | Sim |
| Apelidos continua só leitura | Sim. Sem ação de escrita |
| A troca de rótulo abre Apelidos a outro papel? | Não |
| Quem lê Apelidos no tree atual | Administrador e Operador (leitura do Operador, entrega anterior). Visualizador e Sócio não |
| Segredo novo em arquivo versionado | Não encontrado |
| Só o Administrador cadastra | Sim |
| Achados anteriores agravados | Não |

## BLOQUEIA RELEASE: NÃO

Nenhum achado alto ou crítico. SEG-CT-03 é baixo e a escrita continua recusada no servidor. SEG-CT-02 é informativo. A publicação e a migration hospedada continuam dependendo de pedido explícito do responsável.

## Riscos residuais

- Quem opera o cadastro vê "conta" para o recebedor e "conta" / "Contas bancárias" para banco, agência e conta. RAT-D023 permanece: um recebedor, vários identificadores.
- A frase "Esta conta já está cadastrada na conta {titular}" usa "conta" nos dois sentidos. O titular e o sócio continuam nomeados.
- O Operador lê Pix, contas bancárias e a lista de Apelidos (`can_operate()`, leitura já concedida). Visualizador e Sócio continuam sem essa leitura.
- `canWrite = true` é o padrão de `ReceiversCard` se o chamador omitir a prop. Hoje o detalhe do sócio passa `canWrite={isAdmin}`. A página não é a barreira.
- Campos ocultos continuam adulteráveis no POST; a ação e o banco revalidam. Sem mudança nesta troca.
- O e2e de Apelidos ainda descreve Operador sem acesso. Se a suíte rodou contra o tree atual, esse caso pode falhar por expectativa antiga, sem significar escrita nova.
- Uso interno (RAT-D020): login e papéis no banco seguem a barreira.

## Áreas não verificadas

- Banco hospedado, publicação e qualquer migration fora do Postgres local. Nada foi aplicado.
- Reexecução de `npm run db:test`, Vitest, e2e, `tsc` e fluxo no navegador. Os textos novos não foram clicados nesta revisão. O responsável aprovou rodar o e2e; esta revisão não o executou.
- Consulta ao catálogo vivo do Postgres (privilégios efetivos). A evidência é o SQL versionado e os testes lidos.
- Resultado real do e2e de Apelidos contra a leitura atual do Operador.
- GraphQL, dependências e fluxo de senha, fora deste recorte.
- Conteúdo de `.acessos/`.

Este documento não aprova a entrega, não autoriza migration hospedada e não autoriza publicação.
