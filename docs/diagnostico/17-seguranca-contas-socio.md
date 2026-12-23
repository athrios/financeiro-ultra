# Parecer de segurança — troca de rótulos Recebedores → Contas nas telas do sócio

Parecer independente do agente `seguranca` em 23/12/2026. Somente leitura de código. Não corrige código, não aplica migration, não lê `.acessos/`, não conecta no banco hospedado, não publica e não roda `db reset`. Não autoriza migration hospedada nem publicação.

Escopo: a troca de nome visível aprovada pelo responsável nas telas de cadastro do sócio (`/configuracoes/socios` e rotas filhas). O cadastro continua o da RAT-D023: cada sócio pode ter vários recebedores, cada um com titular, Pix e contas bancárias. RAT-D017 e RAT-D023 não mudam. A ideia "um sócio, uma pessoa, várias contas" não foi implementada e não entra neste parecer.

Fontes: Brain (`00-MOC.md`, `02-Dominio.md`, `10-Seguranca-e-Auditoria.md`, `11-Decisoes.md`); diff real contra `HEAD` (`6f48f95`, CAD-001) dos arquivos da troca e dos caminhos de escrita, erro e recebimento; políticas e funções já versionadas; testes lidos como especificação. Esta revisão não reexecutou pgTAP, Vitest nem o navegador.

O working tree mistura esta troca com entregas anteriores ainda não commitadas (competências, leitura do Operador, leitura do Sócio, mensalidade da época). O diff contra `HEAD` nos arquivos listados **não** é só rótulo. Abaixo, o que pertence a esta troca e o que já estava no tree.

Achados anteriores ainda abertos por decisão do responsável: QA-02, SEG-CR-01, SEG-RV-01, SEG-AP-01 a SEG-AP-04. Esta troca não os agrava (seção própria).

## Veredito

A troca aprovada é de texto visível nas telas do sócio. Rotas `/recebedores`, tabelas, funções, campos ocultos, chaves de aviso (`recebedor-*`) e o parâmetro `?recebedores=` permanecem. A escrita de cadastro continua só no Administrador: `authorizeAdmin()` na ação, `private.require_admin()` no banco, RLS de `receivers` só leitura. Operador, Visualizador e Sócio não ganharam escrita nesta troca.

Não há achado **alto** ou **crítico**. **BLOQUEIA RELEASE: NÃO.**

Este parecer **não** autoriza aplicar migration no banco hospedado nem publicar.

## Diff real

Arquivos da lista, conferidos no diff contra `HEAD`:

| Arquivo | O que o diff mostra |
|---|---|
| `src/app/(app)/configuracoes/socios/page.tsx` | Rótulos "Recebedores" → "Contas"; também esconde "Novo sócio" quando o papel não é Administrador (leitura do Operador, entrega anterior) |
| `src/app/(app)/configuracoes/socios/_components/receivers-card.tsx` | Título, filtro, vazios, `aria-label` e legendas passam a "Contas"; também `canWrite` para o Operador só ler |
| `src/app/(app)/configuracoes/socios/_components/partner-active-control.tsx` | `aria-label` da cascata: "Lista de contas" / "Contas que serão inativadas" |
| `src/app/(app)/configuracoes/socios/[id]/page.tsx` | Faixa de sócio inativo fala em "contas"; também `isAdmin` para Editar/Inativar e `canWrite` no cartão |
| `.../recebedores/novo/page.tsx` | Títulos "Nova conta"; também `guardAdminPage` no lugar de `guardPage` |
| `.../recebedores/[receiverId]/page.tsx` | Título da aba "Conta"; também ficha só leitura `ReceiverReadCard` para quem não é Administrador |
| `.../recebedores/_components/receiver-form.tsx` | "Salvar conta" e "Abrir conta" |
| `.../recebedores/error.tsx` | "Não foi possível carregar esta conta." |
| `src/domain/cadastros/receiver-view.ts` e `partner-view.ts` | Textos de apresentação; endereços e chaves de aviso iguais |
| `src/lib/navigation.ts` | Descrição do item Sócios: "suas contas e apelidos"; o restante do diff (menu do Sócio, `READ_CADASTRO`, Competências/Recebimentos disponíveis) é de entregas anteriores |
| Testes `receiver-view.test.ts`, `partner-view.test.ts`, `actions.test.ts` | Expectativas dos textos novos; rotas e recusas de ação iguais |

Sem mudança neste recorte, conferido com `git diff HEAD` vazio:

- `src/app/(app)/configuracoes/socios/[id]/recebedores/actions.ts`
- `src/lib/cadastro-errors.ts`
- `src/app/(app)/configuracoes/socios/actions.ts`
- `src/server/receivers/receivers.ts`
- `account-list.tsx` (bloco "Contas bancárias")
- `receiver-active-control.tsx` (campos ocultos)
- nenhuma migration nova para esta troca

`authorizeAdmin()` em `src/server/cadastros/authorize.ts` não muda. O diff desse arquivo só acrescenta `authorizeOperate()`, da entrega de recebimentos.

## O que se sustenta

### 1. Autorização, RLS, rota, ação, campo oculto, identificador

- Pastas e URLs continuam `/configuracoes/socios/.../recebedores/...`. Não existe rota `/contas`.
- `receiverNewHref`, `receiverHref` e `receiversFilterHref` em `receiver-view.ts` geram os mesmos caminhos. O filtro continua `?recebedores=inativos` e `?recebedores=todos`. O teste `receiver-view.test.ts` afirma isso.
- A página do sócio lê `query.recebedores`.
- Ações `saveReceiverAction` e `setReceiverActiveAction` chamam `authorizeAdmin()` antes de ler o formulário. Sem sessão: login. Sem Administrador: `FORBIDDEN`, sem RPC.
- Funções `private.save_receiver` e `private.set_receiver_active` começam com `perform private.require_admin()`.
- RLS de `receivers` e `receiver_identifiers`: `SELECT` com `can_operate()` (`20261216000200_operator_read.sql`). Sem política de escrita. `GRANT SELECT` para `authenticated`.
- Campos ocultos iguais: `id`, `partnerId`, `expectedUpdatedAt` no formulário; `id`, `active`, `expectedUpdatedAt` na inativação. O sócio dono na edição continua vindo do banco; o teste de ação afirma que `partnerId` adulterado no formulário não muda o redirecionamento.
- Chaves de aviso na URL continuam `recebedor-criado`, `recebedor-salvo`, `recebedor-inativado`, `recebedor-reativado`, `recebedor-ja-inativo`, `recebedor-ja-ativo`. Só a frase visível mudou.
- Tabelas `receivers` / `receiver_identifiers`, RPCs e nomes de código (`receiver`, `ReceiversCard`) permanecem. RAT-D017: o sistema mantém Recebedor no código e no banco.

A troca de rótulo, isolada, não altera autorização, RLS, rota, ação, campo oculto nem identificador.

### 2. Mensagens de erro do servidor

`src/lib/cadastro-errors.ts` e as ações não foram editados. Nas telas do sócio, o Administrador ainda vê, entre outras:

- "Este recebedor foi alterado enquanto você editava."
- "Esta chave Pix já está cadastrada no recebedor …"
- "O sócio de um recebedor não pode ser trocado. Inative este recebedor e cadastre outro."
- "A lista de recebedores deste sócio mudou."
- "Reative o sócio antes de cadastrar ou reativar um recebedor."
- validação "Escolha o sócio do recebedor." / "Identificador de recebedor inválido."

Classificação: **inconsistência de rótulo**. Não vaza dado novo. O `detail` com nome, Pix ou conta de outro cadastro já existia e o comentário do arquivo exige `require_admin()` antes de montar dado de terceiro. A ação pedida continua identificável (salvar, inativar, reativar, abrir o cadastro dono). Não confunde a ponto de gravar outro objeto: o botão e o diálogo já dizem "conta", e o erro descreve o mesmo cadastro.

A tela de lançamento continua com "Este recebedor está inativo." em `competencia-errors.ts`, alinhada ao rótulo "Recebedor" dessa tela.

### 3. Lançamento e ficha do recebimento

- Formulário: `Label` "Recebedor", `id="recebedor"`, `name="receiverId"`. A ajuda diz "A conta que recebeu…", texto já existente, sem trocar o rótulo do campo.
- Ficha: "Recebedor:" com link `/configuracoes/socios/${receipt.receiverPartnerId}/recebedores/${receipt.receiverId}`.
- Lista: coluna "Recebedor" e o mesmo caminho `/recebedores/`.
- `showReceiver` / `canOperate`: só Administrador e Operador. Visualizador e Sócio não veem o nome nem o link.
- Página de lançamento: `guardOperatePage`. Visualizador e Sócio não abrem o formulário.

O bloco interno do formulário de cadastro permanece "Contas bancárias" (`account-list.tsx`, `RECEIVER_FIELD_LABELS.accounts`).

### 4. Segredos

Nos arquivos da troca e nas telas de sócio/recebedor: nenhum URL de projeto, ref do Supabase, chave, senha ou e-mail real. Testes seguem com nomes fictícios (RAT-D019). `.acessos/` não foi lido.

### 5. Papéis e escrita

| Papel | Telas do sócio / contas | Escrita de recebedor |
|---|---|---|
| Administrador | Abre; formulário e botões de gravar | Sim: ação + `require_admin()` |
| Operador | Menu `READ_CADASTRO`; lê (entrega anterior, `can_operate()`). Sem botão de gravar no detalhe (`canWrite={isAdmin}`). `/recebedores/novo` usa `guardAdminPage`. Ficha sem formulário | Não. Ação recusa. Banco recusa. pgTAP `10_cad_roles_matrix`: `save_receiver` / `set_receiver_active` → `ADMIN_REQUIRED` |
| Visualizador | Fora de `READ_CADASTRO`; `guardPage` devolve "Sem permissão". RLS: 0 linhas em `receivers` | Não |
| Sócio (`PARTNER`) | Igual ao Visualizador neste item de menu. RLS: 0 linhas em `receivers` | Não |

A troca de rótulo não inclui Operador, Visualizador nem Sócio em `authorizeAdmin` nem em `require_admin()`. `authorizeOperate()` não é usado nas ações de recebedor.

Cadastro de sócio (`savePartnerAction`, `setPartnerActiveAction`) continua em `authorizeAdmin()`. Páginas `novo` e `editar` de sócio: `guardAdminPage`.

## Achados

### SEG-CT-01 · informativo

- **Evidência:** `src/lib/cadastro-errors.ts` (não alterado) e `actions.test.ts` ainda esperam frases com "recebedor" depois do sucesso visível "Conta cadastrada." Exemplos: linhas 297, 345-352, 634, 671, 722 de `cadastro-errors.ts`; o teste de ação ainda afirma "Este recebedor foi alterado enquanto você editava."
- **Cenário:** o Administrador grava ou inativa na tela "Contas" e lê um erro que fala "recebedor".
- **Impacto:** vocabulário misto na mesma tela. Sem vazamento. Sem troca de objeto gravado. Sem mudança de permissão.
- **Correção recomendada:** se o responsável quiser o mesmo nome nas falhas, atualizar só as frases visíveis de `cadastro-errors.ts` (e os testes que as fixam), mantendo hints, `detail` e `require_admin()`. Não é exigência de segurança.
- **Como validar:** provocar `STALE_VERSION` e `IDENTIFIER_TAKEN` na edição; a frase nova, se houver, não inclui dado além do que o Administrador já via; Operador continua recebendo `ADMIN_REQUIRED` sem `detail`.

### SEG-CT-02 · informativo

- **Evidência:** o cartão do sócio chama-se "Contas" e a tabela do mesmo cartão mantém a coluna "Contas" para banco/agência/conta (`receivers-card.tsx`). O formulário mantém "Contas bancárias". Um recebedor (RAT-D023) pode ter várias contas bancárias. A tela passou a chamar o recebedor de "conta".
- **Cenário:** na leitura, "Contas" no título e "Contas" na coluna podem parecer a mesma coisa. A inativação pelo botão "Inativar conta" age no recebedor inteiro (titular, Pix e contas bancárias), não numa linha bancária. O diálogo ainda mostra o nome do titular e diz que o cadastro e os recebimentos já registrados continuam.
- **Impacto:** clareza de rótulo. A ação no servidor não mudou (`set_receiver_active`). Sem escrita nova. Sem dado a mais.
- **Correção recomendada:** decisão de produto, se o responsável quiser distinguir o cadastro (recebedor) da linha bancária. Fora desta revisão de segurança, salvo se a confusão passar a esconder o efeito da inativação. Hoje o diálogo descreve o efeito.
- **Como validar:** inativar pelo cartão; o diálogo nomeia o titular; depois da confirmação o recebedor inteiro fica inativo; a linha bancária isolada continua sendo inativada só dentro do formulário, no bloco "Contas bancárias".

### SEG-CT-03 · baixo

- **Evidência:** em `receivers-card.tsx`, o botão do cabeçalho "Nova conta" exige `canWrite && partner.active`. No estado vazio, o link "Nova conta" exige só `partner.active && status !== "INACTIVE"` (linhas 82-87), sem `canWrite`. O comentário do componente ainda diz "só o Administrador chega aqui". Quem não é Administrador e abre o detalhe (Operador, pela leitura já existente) vê o atalho. `/recebedores/novo` responde com `guardAdminPage` ("Sem permissão"). `saveReceiverAction` recusa quem não é Administrador.
- **Cenário:** Operador abre um sócio sem contas ativas no filtro padrão e clica "Nova conta". A página de cadastro recusa. POST direto na ação também recusa.
- **Impacto:** atalho de escrita visível para quem não grava. A barreira de servidor segura. Não é escrita concedida. O furo do estado vazio é anterior ao `canWrite`; esta troca só renomeou o botão para "Nova conta".
- **Correção recomendada:** no estado vazio, mostrar "Nova conta" só com `canWrite`, como no cabeçalho. Atualizar o comentário do cartão.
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

Os sete continuam abertos, no mesmo estado, por decisão do responsável.

## Controles pedidos nesta revisão

| Pergunta | Resultado |
|---|---|
| A troca é só texto visível? | Sim, no recorte aprovado. O diff contra `HEAD` mistura leitura do Operador já existente no tree. |
| Autorização, RLS, rota, ação, campo oculto ou identificador mudou nesta troca? | Não |
| Rotas `/recebedores` e `?recebedores=` | Permanecem |
| Erros do servidor ainda dizem "recebedor" | Sim. Inconsistência de rótulo, sem vazamento (SEG-CT-01) |
| Lançamento e ficha com "Recebedor" e link `/recebedores/` | Sim |
| Bloco "Contas bancárias" | Permanece |
| Segredo novo em arquivo versionado | Não encontrado |
| Só o Administrador cadastra | Sim |
| Operador, Visualizador e Sócio ganharam escrita | Não |
| Achados anteriores agravados | Não |

## BLOQUEIA RELEASE: NÃO

Nenhum achado alto ou crítico. SEG-CT-03 é baixo e a escrita continua recusada no servidor. SEG-CT-01 e SEG-CT-02 são informativos. A publicação e a migration hospedada continuam dependendo de pedido explícito do responsável.

## Riscos residuais

- Quem opera o cadastro passa a ver "Contas" para o recebedor e "Contas" / "Contas bancárias" para banco, agência e conta. RAT-D023 permanece: um recebedor, vários identificadores.
- O Operador lê Pix e contas bancárias nas telas do sócio (`can_operate()`, RAT-D023). Isso é da leitura já concedida, não desta troca de nome. Visualizador e Sócio continuam sem essa leitura.
- `ReceiverReadCard` mostra Pix e contas completos a quem lê e não é Administrador. Coerente com RAT-D023 ("ver completo") e com o RLS atual. A troca só pôs o título "Dados da conta".
- `canWrite = true` é o padrão de `ReceiversCard` se o chamador omitir a prop. Hoje o detalhe do sócio passa `canWrite={isAdmin}`. A página não é a barreira.
- Campos ocultos continuam adulteráveis no POST; a ação e o banco revalidam. Sem mudança nesta troca.
- Uso interno (RAT-D020): login e papéis no banco seguem a barreira.

## Áreas não verificadas

- Banco hospedado, publicação e qualquer migration fora do Postgres local. Nada foi aplicado.
- Reexecução de `npm run db:test`, Vitest, `tsc` e fluxo no navegador. Os textos novos não foram clicados nesta revisão.
- Consulta ao catálogo vivo do Postgres (privilégios efetivos). A evidência é o SQL versionado e os testes lidos.
- Telas de Apelidos, e2e `cad-receivers` e comentários internos que ainda dizem "recebedor".
- GraphQL, dependências e fluxo de senha, fora deste recorte.
- Conteúdo de `.acessos/`.

Este documento não aprova a entrega, não autoriza migration hospedada e não autoriza publicação.
