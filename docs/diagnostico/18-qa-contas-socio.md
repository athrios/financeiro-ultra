# QA — rótulos Contas nas telas do sócio

| Campo | Valor |
|---|---|
| Agente | `qa` |
| Data | 23/12/2026 |
| Escopo | Troca de rótulos "Recebedores" → "Contas" nas telas do sócio. Só o ambiente local |
| O que esta passagem não fez | Não corrigiu código. Não editou o Brain, o plano aprovado nem `docs/features/FND-001-fundacao/01-plano.md`. Não leu `.acessos/`. Não aplicou migration. Não publicou. Não rodou `supabase db reset`, `migration down` nem truncate. Não rodou `npm run db:test`. Não gravou senha. Não autoriza publicação |

## Resultado

**APROVADO COM RESSALVAS**

Os critérios de aceite da troca de rótulos conferem no código e na sessão de Administrador em `http://localhost:3001`. A lista de sócios mostra a coluna e os cartões **Contas**, com a descrição "Cadastro de sócios, suas contas e apelidos." O detalhe mostra o cartão **Contas**, o botão **Nova conta** e o filtro **Situação das contas**. As páginas abertas a partir do sócio usam o título **Nova conta** e **Conta**, o botão **Salvar conta** no cadastro novo e os botões **Inativar conta** / **Reativar conta**. Os avisos **Conta cadastrada.**, **Conta inativada.** e **Conta reativada.** aparecem. O bloco interno do formulário continua **Contas bancárias**. O lançamento e a ficha do recebimento continuam com **Recebedor**. As rotas `/configuracoes/socios/.../recebedores/...` e o parâmetro `?recebedores=` permanecem. Não houve migration nova desta entrega. Quem cadastra continua sendo só o Administrador.

A ideia "um sócio, uma pessoa, várias contas" não faz parte desta entrega e não entra no veredito.

As ressalvas são textos de erro e de validação que o usuário ainda lê com a palavra "recebedor" ao salvar ou inativar na sessão do sócio; a suíte e2e ainda espera os rótulos antigos; e o diálogo de cascata da inativação do sócio não pôde ser aberto na tela, porque os três sócios deste banco estão indicados em clientes.

Este arquivo **não** autoriza publicação nem migration.

## Suítes

| Suíte | Resultado |
|---|---|
| `npx tsc --noEmit` | Passou (código 0) |
| `npx vitest run src/domain/cadastros/receiver-view.test.ts src/domain/cadastros/partner-view.test.ts "src/app/(app)/configuracoes/socios/[id]/recebedores/actions.test.ts" "src/app/(app)/configuracoes/socios/actions.test.ts"` | 4 arquivos, 79 testes, passou |
| `npx vitest run` | 53 arquivos, 960 testes, passou |
| `npm run test:e2e` | Não rodou. Os arquivos `tests/e2e/cad-ux.e2e.test.ts` e `tests/e2e/cad-receivers.e2e.test.ts` ainda esperam "Novo recebedor", "Recebedor", "Inativar recebedor", "Reativar recebedor" e "Recebedor inativo" |
| `npm run db:test` | Não rodou, de propósito, neste banco populado |

## Conferência na tela (Administrador, sessão já aberta)

Sessão: Administrador Exemplo. Nenhum cadastro foi gravado, inativado ou reativado. Os avisos foram conferidos só pela chave `?aviso=` na URL.

- Lista `/configuracoes/socios`: descrição "Cadastro de sócios, suas contas e apelidos."; cabeçalhos da tabela Sócio, Clientes, **Contas**, Situação; cartões com **Contas**. Sócio Exemplo A: 2 ativos. Sócio Exemplo B: 1 ativo. Sócio Exemplo C: 0 ativos e 1 inativo. A palavra "Recebedores" não aparece no texto da página.
- Detalhe do Sócio Exemplo A: cartão **Contas**, **Nova conta**, filtro **Situação das contas**, ações **Inativar conta**.
- Detalhe do Sócio Exemplo C, filtro Ativos: "Este sócio não tem contas ativas." e "Há 1 conta inativa neste sócio."
- Detalhe do Sócio Exemplo A, `?recebedores=inativos`: "Nenhuma conta inativa."
- Detalhe do Sócio Exemplo C, `?recebedores=inativos`: a conta inativa aparece, com **Reativar conta**. O link do filtro Inativos aponta para `?recebedores=inativos`.
- `/configuracoes/socios/.../recebedores/novo`: título da aba e `h1` **Nova conta**; botão **Salvar conta**; bloco **Contas bancárias**. A rota continua com `recebedores`.
- Página da conta ativa: título da aba **Conta**; `h1` é o nome do titular; **Inativar conta**; **Salvar alterações**; **Contas bancárias**. Sem a palavra Recebedor no texto.
- Página da conta inativa do Sócio Exemplo C: título da aba **Conta**; faixa "Conta inativa. Você pode corrigir os dados, mas ela só volta a ser usada depois de reativada."; **Reativar conta**.
- Avisos no detalhe: `?aviso=recebedor-criado` → "Conta cadastrada."; `?aviso=recebedor-inativado` → "Conta inativada."; `?aviso=recebedor-reativado` → "Conta reativada."
- Diálogo **Inativar sócio** do Sócio Exemplo C: variante de bloqueio, porque o sócio está em 14 clientes. A lista "Contas que serão inativadas" não aparece nessa variante.
- Lançamento `/recebimentos/novo`: rótulo **Recebedor**.
- Ficha `/recebimentos/f690b9a6-b65f-4ad6-87f0-e020b7194f02`: "Recebedor: Sócio Exemplo A · Sócio Exemplo A". Cliente Ateliê Norte Ltda, R$ 100,00, 16/12/2026.

## Matriz de testes

| ID | Cenário | Esperado | Obtido | Status | Evidência |
|---|---|---|---|---|---|
| C01 | Lista de sócios: coluna e cartões | "Contas", não "Recebedores" | Tabela com cabeçalho Contas. Cartões com dt Contas. Texto da página sem "Recebedores" | PASSOU | Tela da lista; `socios/page.tsx` |
| C02 | Descrição da lista | "Cadastro de sócios, suas contas e apelidos." | Esse texto no cabeçalho da lista | PASSOU | Tela da lista; `socios/page.tsx`; `navigation.ts` |
| C03 | Detalhe: cartão, botão e filtro | Cartão "Contas"; botão "Nova conta"; filtro "Situação das contas" | Os três textos no detalhe dos Sócios Exemplo A e C | PASSOU | Tela do detalhe; `receivers-card.tsx` |
| C04 | Estados vazios e legendas do cartão | Falam em conta/contas | "Este sócio não tem contas ativas."; "Há 1 conta inativa neste sócio."; "Nenhuma conta inativa."; legendas Contas. Código: "Este sócio ainda não tem contas."; "Reative o sócio para cadastrar contas." | PASSOU | Tela; `receiver-view.ts`; `receiver-view.test.ts` |
| C05 | Diálogo de inativar sócio: lista e cascata | "Contas que serão inativadas" e textos com conta/contas | Código e testes: lista com esse nome acessível; "A conta ativa..."; "As {n} contas ativas..."; "Inativar sócio e {n} contas". Na tela só a variante de bloqueio, porque os sócios estão em clientes | RESSALVA | `partner-active-control.tsx`; `partner-view.ts`; `partner-view.test.ts`. Cascata não vista na tela |
| C06 | Página nova | Título "Nova conta"; botão "Salvar conta" | Aba e `h1` "Nova conta"; botão "Salvar conta" | PASSOU | Tela; `recebedores/novo/page.tsx`; `receiver-form.tsx` |
| C07 | Página da conta | Título "Conta"; "Inativar conta" / "Reativar conta" | Aba "Conta". Conta ativa: "Inativar conta". Conta inativa: "Reativar conta". O `h1` continua o nome do titular | PASSOU | Tela; `recebedores/[receiverId]/page.tsx`; `receiver-view.ts` |
| C08 | Avisos de sucesso | "Conta cadastrada.", "Conta inativada.", "Conta reativada." | Os três textos no detalhe, pela chave `?aviso=recebedor-*` | PASSOU | Tela; `partner-view.ts`; `receiver-view.test.ts` |
| C09 | Bloco interno do formulário | Continua "Contas bancárias" | Legenda "Contas bancárias" no cadastro novo e na edição | PASSOU | Tela; `account-list.tsx` |
| C10 | Lançamento e ficha do recebimento | Continuam com "Recebedor" | Lançamento: rótulo Recebedor. Ficha: "Recebedor: Sócio Exemplo A · Sócio Exemplo A". Lista de recebimentos no código: coluna Recebedor | PASSOU | Telas; `receipt-form.tsx`; `recebimentos/[id]/page.tsx`; `receipt-table.tsx` |
| C11 | Rotas e filtro na URL | `/configuracoes/socios/.../recebedores/...` e `?recebedores=` | Cadastro novo, edição e filtro Inativos usam esses endereços | PASSOU | Tela; `receiver-view.ts`; `receiver-view.test.ts` |
| C12 | Sem migration e sem mudança de quem cadastra | Nenhuma migration nova; só Administrador grava conta | Esta passagem não aplicou migration. `authorizeAdmin` exige Administrador. Página nova usa `guardAdminPage`. Testes de ação recusam quem não é Administrador | PASSOU | `authorize.ts`; `actions.ts`; `actions.test.ts`; `novo/page.tsx` |
| C13 | Tipos | `tsc` passa | Código 0 | PASSOU | Esta execução |
| C14 | Testes de visão e ações | Passam | 79 testes nos 4 arquivos; 960 no Vitest completo | PASSOU | Esta execução |
| C15 | Busca de "Recebedor" nas telas do sócio | Distinguir comentário, rota, chave de aviso e texto lido | Textos principais da tela já falam em conta. Comentários, rotas e chaves `aviso=recebedor-*` permanecem. Restam mensagens de erro e de validação com "recebedor" | RESSALVA | Busca em `src/app/(app)/configuracoes/socios`; `cadastro-errors.ts`; `schemas.ts` |
| C16 | Mensagens de `cadastro-errors.ts` com "recebedor" | Registrar se o usuário as vê ao salvar ou inativar | Sim, nas falhas de salvar, inativar e reativar. Lista na seção seguinte | RESSALVA | `cadastro-errors.ts`; `receiver-form.tsx`; `receiver-active-control.tsx`; `partner-active-control.tsx`; testes de ação |
| C17 | Nomes fictícios | RAT-D019 | Sócios e clientes citados são fictícios | PASSOU | Tela; testes |
| C18 | Dados locais preservados | Sem gravar, inativar ou reativar | Esta passagem só leu telas e abriu o diálogo de bloqueio, sem confirmar | PASSOU | Esta execução |
| C19 | Fora desta entrega: um sócio, uma pessoa, várias contas | Não reprovar por isso | Não avaliado como critério | PASSOU | Pedido desta QA |

## Textos visíveis que ainda dizem "recebedor"

Comentário de código, nome de arquivo, rota `/recebedores/` e chave `aviso=recebedor-criado` (e as demais chaves `recebedor-*`) não são o texto que a pessoa lê. Abaixo só o que a sessão do sócio pode mostrar.

### `src/lib/cadastro-errors.ts` — o usuário vê ao salvar ou inativar

Estas frases saem na tela quando a ação falha. O formulário mostra `error.message` no resumo ou no campo. O diálogo de inativar/reativar conta mostra `error.message`. O diálogo de inativar sócio mostra a frase de `RECEIVERS_CHANGED`.

| Quando | Texto que a pessoa lê | A pessoa vê na sessão do sócio? |
|---|---|---|
| Salvar conta, conflito de versão | "Este recebedor foi alterado enquanto você editava. Suas alterações não foram salvas." | Sim. Teste de `saveReceiverAction` espera essa frase |
| Inativar conta, conflito de versão | "Este recebedor foi alterado por outra pessoa. A inativação não foi feita. Atualize a tela e tente de novo." | Sim. Teste de `setReceiverActiveAction` espera essa frase |
| Reativar conta, conflito de versão | "Este recebedor foi alterado por outra pessoa. A reativação não foi feita. Atualize a tela e tente de novo." | Sim, no mesmo molde |
| Pix, conta bancária ou forma do nome repetidos | "... já está cadastrada no recebedor {titular}, do sócio {nome}." | Sim, ao salvar |
| Reativar com Pix ou conta já em uso | "Não foi possível reativar: ... já está em uso pelo recebedor ..." | Sim, ao reativar |
| Identificador repetido sem tipo no detalhe | "Este item já está cadastrado em outro recebedor." | Sim, se o banco não mandar o tipo |
| Forma do nome igual ao nome de outro sócio | "Este nome já é usado pelo sócio {nome}. Use um nome que identifique só este recebedor." | Sim, ao salvar |
| Sócio dono inativo | "O sócio {nome} está inativo. Reative o sócio antes de cadastrar ou reativar um recebedor." | Sim, ao salvar ou reativar. A tela às vezes troca o diálogo pelo bloqueio; a frase ainda pode aparecer no erro |
| Sócio do recebedor não encontrado | "O sócio deste recebedor não foi encontrado." | Sim, se o `partner_id` falhar |
| Sócio de um recebedor imutável | "O sócio de um recebedor não pode ser trocado. Inative este recebedor e cadastre outro." | Sim, se essa recusa do banco chegar |
| Inativar sócio, lista de contas mudou | "A lista de recebedores deste sócio mudou. Confira a lista atualizada e confirme de novo." | Sim, no diálogo de inativar sócio. O teste de `setPartnerActiveAction` espera essa frase |
| Inativar sócio ainda com contas ativas | "O sócio ainda tem recebedores ativos. Atualize a página, confira a lista e tente de novo." | Sim, se o banco recusar com `PARTNER_HAS_ACTIVE_RECEIVERS` |

### Validação em `src/domain/cadastros/schemas.ts`

| Texto | A pessoa vê na sessão do sócio? |
|---|---|
| "Escolha o sócio do recebedor." | Só se o cadastro novo chegar sem sócio. O formulário envia o sócio da rota; o teste cobre o envio sem esse campo |
| "Identificador do recebedor inválido." | Só se o identificador da conta for inválido no envio de inativar/reativar |
| "Identificador de recebedor inválido." | Só se a lista confirmada na inativação do sócio trouxer identificador inválido |

### Outras telas, fora do critério principal

A página Apelidos ainda mostra "Variação do nome de recebedor", "(recebedor inativo)" e "cadastrados dentro de cada sócio, recebedor e cliente." Isso não é tela do sócio. Fica registrado como regressão de vocabulário adjacente.

As mensagens de lançamento em `src/lib/competencia-errors.ts` ("Este recebedor está inativo.", "O sócio deste recebedor está inativo.") pertencem ao fluxo de recebimento, que o critério manda manter com "Recebedor".

## Busca nas telas do sócio

Nas páginas e componentes de `/configuracoes/socios`, a palavra Recebedor/Recebedores que restou está em comentário, import, rota ou chave de aviso. O texto lido no caminho feliz já usa conta/contas. Os botões da lista usam o nome acessível "Editar conta {titular}", "Inativar conta {titular}" e "Reativar conta {titular}". O link de identificador repetido diz "Abrir conta".

O filtro do cartão continua com as opções "Ativos", "Inativos" e "Todos", no masculino, iguais às da lista de sócios. O critério pedia o rótulo "Situação das contas", que está na tela.

## Regressão

Fora do caminho principal desta troca:

- Lançamento e ficha do recebimento continuam com "Recebedor". A coluna da lista de recebimentos também.
- Rotas internas e o parâmetro `?recebedores=` não mudaram.
- Quem grava sócio e conta continua sendo o Administrador. Operador, Visualizador e Sócio seguem recusados nas ações, pelos testes de unidade.
- O bloco "Contas bancárias" do formulário permanece.
- Vitest completo: 960 testes, inclusive autorização, cadastros e recebimentos.
- A página Apelidos e as mensagens de erro de cadastro ainda usam "recebedor".
- A suíte e2e de cadastro não foi reexecutada e ainda afirma os rótulos antigos.

## Bugs

Nenhum critério de aceite da lista aprovada falhou na tela nem no código do caminho feliz.

### QA-C01 — Mensagens de erro ainda dizem "recebedor"

Severidade: **média** para o vocabulário desta entrega; **baixa** para o fluxo, porque a ação continua recusando e gravando como antes.

Passos: na sessão do Administrador, salvar uma conta com chave Pix já usada em outra conta, ou provocar conflito de versão ao salvar ou inativar.

Esperado pelo vocabulário novo das telas: a falha fala em conta.

Obtido: a falha fala em recebedor. A pessoa vê essa frase ao salvar ou inativar.

Impacto: a tela de sucesso fala em conta e a tela de erro volta a "recebedor". Não impede o cadastro.

### QA-C02 — E2e ainda espera os rótulos antigos

Severidade: **média** para a suíte; não observada nesta passagem porque o e2e não rodou.

`tests/e2e/cad-ux.e2e.test.ts` espera título "Novo recebedor" e "Recebedor". `tests/e2e/cad-receivers.e2e.test.ts` espera "Inativar recebedor", "Reativar recebedor" e "Recebedor inativo". A tela agora mostra "Nova conta", "Conta", "Inativar conta", "Reativar conta" e "Conta inativa."

## Cobertura não realizada

| O que | Por quê |
|---|---|
| Diálogo de cascata na tela, com a lista "Contas que serão inativadas" | Os três sócios deste banco estão indicados em clientes. Abrir a cascata exigiria retirar o sócio dos clientes e alterar o dado que deve ser preservado. O texto foi conferido no código e nos testes de `partner-view` |
| Gravar, inativar ou reativar uma conta de verdade | Preservar o banco local. Os avisos foram lidos pela chave `?aviso=` |
| Sócio inativo na tela ("Reative o sócio para cadastrar contas.") | A lista aberta estava no filtro Ativos. Não havia sócio inativo nessa vista |
| Sessão de Operador, Visualizador ou Sócio | O pedido pedia a sessão de Administrador já aberta. A permissão de cadastro foi conferida no código e nos testes de ação |
| `npm run test:e2e` | Fora da lista pedida. Os arquivos ainda esperam os rótulos antigos |
| `npm run db:test` | O pedido proibiu neste banco populado |
| Contagem SQL de clientes, competências e recebimentos | Esta passagem não gravou nada. A ficha do único recebimento continuou a mesma |

## Veredito

**APROVADO COM RESSALVAS**

Os rótulos pedidos nas telas do sócio estão no código e foram vistos na sessão de Administrador. Lançamento e ficha mantêm "Recebedor". Rotas e permissão de cadastro permanecem.

Ressalvas: mensagens de erro e de validação ainda dizem "recebedor" e a pessoa as vê ao salvar ou inativar; o e2e não acompanhou a troca; a cascata da inativação do sócio não foi vista na tela deste banco.

Não autoriza publicação.

## Revalidação QA-C02

| Campo | Valor |
|---|---|
| Agente | `qa` |
| Data | 23/12/2026 |
| Escopo | Só o achado QA-C02: a suíte e2e ainda esperava os rótulos antigos das telas do sócio |
| O que esta passagem não fez | Não corrigiu código. Não editou o Brain nem o plano. Não leu `.acessos/`. Não rodou `db reset`. Não publicou. Não reiniciou o servidor em `http://localhost:3001`. Não gravou senha. Não rodou `npm run test:e2e` |

### O que conferiu

Conferência só no código. A suíte e2e não rodou.

O `git diff` dos dois arquivos citados mostra só a troca dos textos visíveis:

- `tests/e2e/cad-ux.e2e.test.ts`: o título esperado da página nova passou de "Novo recebedor" para **"Nova conta"**; o da edição passou de "Recebedor" para **"Conta"**.
- `tests/e2e/cad-receivers.e2e.test.ts`: passou a esperar **"Inativar conta"**, **"Conta inativa"**, **"Reativar conta"** e **"Não é possível cadastrar conta para um sócio inativo"**.

Esses textos batem com `src/`:

| Afirmação e2e | Texto atual em `src/` | Evidência |
|---|---|---|
| título "Nova conta" | `metadata.title` e `h1` **Nova conta** | `recebedores/novo/page.tsx` |
| título "Conta" | `metadata.title` **Conta** (o `h1` continua o nome do titular; o e2e de UX só lê o `<title>`) | `recebedores/[receiverId]/page.tsx` |
| "Inativar conta" | `receiverActionLabel("deactivate")` | `receiver-view.ts`; `receiver-active-control.tsx`; `receiver-view.test.ts` |
| "Conta inativa" | faixa `RECEIVER_INACTIVE_BANNER`, que começa com "Conta inativa." | `receiver-view.ts`; `receiver-form.tsx` |
| "Reativar conta" | `receiverActionLabel("reactivate")` | `receiver-view.ts`; `receiver-active-control.tsx` |
| "Não é possível cadastrar conta para um sócio inativo" | `RECEIVER_PARTNER_INACTIVE_BLOCK` | `receiver-view.ts`; `recebedores/novo/page.tsx` |

Busca em `tests/e2e`: os rótulos antigos "Novo recebedor", "Inativar recebedor", "Reativar recebedor", "Recebedor inativo", "Não é possível cadastrar recebedor" e o título "Recebedor" não aparecem mais. Os nomes internos dos casos ("novo recebedor", "edição do recebedor") continuam; não são o texto da tela.

O que o pedido mandou permanecer como está, permanece:

- Rotas `/configuracoes/socios/.../recebedores/...` e o filtro `?recebedores=`. O e2e de contas ainda usa esses endereços.
- Chaves `aviso=recebedor-criado`, `recebedor-salvo`, `recebedor-inativado`, `recebedor-reativado`, `recebedor-ja-inativo` e `recebedor-ja-ativo`. O e2e de contas ainda espera essas chaves no flash.
- Mensagens de erro do servidor com "recebedor". O e2e de contas ainda espera "Esta chave Pix já está cadastrada no recebedor", "Esta conta já está cadastrada no recebedor" e "Esta forma do nome já está cadastrada no recebedor". `src/lib/cadastro-errors.ts` e `src/domain/cadastros/schemas.ts` continuam com as frases de QA-C01.

A página Apelidos não entrou na troca. `src/domain/cadastros/alias-view.ts` continua com **"(recebedor inativo)"**, "Variação do nome de recebedor" e "cadastrados dentro de cada sócio, recebedor e cliente." `tests/e2e/cad-aliases.e2e.test.ts` continua esperando `(recebedor inativo)` e "Variação do nome de recebedor". Esse arquivo não está no diff desta correção.

### Matriz desta revalidação

| ID | Cenário | Esperado | Obtido | Status | Evidência |
|---|---|---|---|---|---|
| C02-R1 | Títulos e2e de UX | "Nova conta" e "Conta" | Os dois títulos no arquivo e2e batem com `metadata` das páginas | PASSOU NO CÓDIGO | `cad-ux.e2e.test.ts`; `novo/page.tsx`; `[receiverId]/page.tsx` |
| C02-R2 | Textos e2e da conta | Inativar/reativar, faixa de inativa e bloqueio do sócio inativo falam em conta | Os quatro textos do e2e batem com `receiver-view.ts` e com os componentes | PASSOU NO CÓDIGO | `cad-receivers.e2e.test.ts`; `receiver-view.ts`; `receiver-form.tsx`; `receiver-active-control.tsx` |
| C02-R3 | Rótulos antigos no e2e | Não restar afirmação visível com os rótulos antigos das telas do sócio | Busca em `tests/e2e` sem esses textos | PASSOU NO CÓDIGO | Busca em `tests/e2e` |
| C02-R4 | Rotas, chaves de aviso e erros do servidor | Continuam com "recebedor" | Rotas `/recebedores`, `?recebedores=`, chaves `aviso=recebedor-*` e frases de `cadastro-errors.ts` / `schemas.ts` iguais; o e2e de contas ainda as espera | PASSOU | `receiver-view.ts`; `actions.ts`; `cadastro-errors.ts`; `cad-receivers.e2e.test.ts` |
| C02-R5 | Apelidos fora da troca | Página e e2e continuam com "(recebedor inativo)" | Código e `cad-aliases.e2e.test.ts` mantêm o texto | PASSOU | `alias-view.ts`; `aliases-list.tsx`; `cad-aliases.e2e.test.ts` |
| C02-R6 | Execução de `npm run test:e2e` | Rodar contra `next start` | Não rodou. `http://localhost:3001/login` respondeu 200 com cliente HMR do Turbopack, `react-dom-client.development` e `"b":"development"`. Isso é `next dev`. A suíte pede `next start` | PENDENTE | `vitest.e2e.config.mts`; `package.json` (`dev` e `start` na porta 3001); GET `/login` nesta passagem |

### O que continua pendente

- `npm run test:e2e` contra `next start` na porta 3001. Esta passagem não reiniciou o `next dev` atual e não rodou a suíte.
- QA-C01 (mensagens de erro ainda com "recebedor") não entra nesta revalidação.
- As demais ressalvas do relatório original (cascata na tela, sessões que não são Administrador) também ficam fora deste recorte.

### Status de QA-C02

**Resolvido no código, pendente de execução.**

No código, as afirmações de texto visível das telas de conta acompanharam os rótulos atuais. Apelidos, rotas, chaves de aviso e erros do servidor ficaram como o pedido mandou. A suíte e2e ainda não foi executada, então o achado não fecha com evidência de teste verde.

Esta revalidação não altera o veredito geral do relatório original e não autoriza publicação.
