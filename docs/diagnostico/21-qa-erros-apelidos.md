# QA — erros e Apelidos passam a dizer "conta"

| Campo | Valor |
|---|---|
| Agente | `qa` |
| Data | 23/12/2026 |
| Escopo | Segunda rodada de rótulos, aprovada pelo responsável em 23/12/2026. Mensagens de erro e de validação da sessão do sócio e textos da página Apelidos. Só o ambiente local |
| O que esta passagem não fez | Não corrigiu código. Não editou o Brain, o plano aprovado nem `docs/features/FND-001-fundacao/01-plano.md`. Não leu `.acessos/`. Não aplicou migration. Não publicou. Não rodou `supabase db reset`, `migration down` nem truncate. Não rodou `npm run db:test`. Não reexecutou o e2e contra o `next dev` atual. Não reiniciou o servidor em `http://localhost:3001`. Não gravou senha. Não autoriza publicação |

## Resultado

**APROVADO COM RESSALVAS**

Os critérios desta rodada conferem no código, no Vitest e na sessão de Administrador em `http://localhost:3001`. As mensagens de `src/lib/cadastro-errors.ts` e de `src/domain/cadastros/schemas.ts` que a pessoa lê ao salvar, inativar ou reativar na sessão do sócio falam em **conta**. A página Apelidos mostra o filtro **Variação do nome da conta** e o aviso **(conta inativa)**. O texto vazio no código é "sócio, conta e cliente". O lançamento e a ficha do recebimento continuam com **Recebedor**. Os erros de `src/lib/competencia-errors.ts` continuam com "recebedor". As rotas `/recebedores` e as chaves `aviso=recebedor-*` permanecem. O bloco **Contas bancárias** permanece.

As 12 falhas do e2e já executado nesta sessão (188 passaram, 12 falharam) são suíte desatualizada em relação à leitura já existente de Operador e Sócio. Não são defeito desta rodada de rótulos. A suíte não foi corrigida.

As ressalvas são de cobertura: o texto vazio de Apelidos não aparece neste banco populado; as frases de erro não foram provocadas na tela, para preservar os dados; o e2e não está verde por causa dessas 12 falhas de acesso.

Este arquivo **não** autoriza publicação nem migration.

## Suítes

| Suíte | Resultado |
|---|---|
| `npx tsc --noEmit` | Passou (código 0) |
| `npx vitest run` | 53 arquivos, 960 testes, passou |
| `npm run test:e2e` | Não reexecutado nesta passagem. A execução anterior desta sessão, contra `next start` e sem `db reset`, deu 10 arquivos, 200 testes, 188 passaram e 12 falharam |
| `npm run db:test` | Não rodou, de propósito, neste banco populado |

## Conferência na tela (Administrador, sessão já aberta)

Sessão: Administrador Exemplo. Nenhum cadastro foi gravado, inativado ou reativado.

- Ficha `/recebimentos/f690b9a6-b65f-4ad6-87f0-e020b7194f02`: "Recebedor: Sócio Exemplo A · Sócio Exemplo A". Cliente Ateliê Norte Ltda, R$ 100,00, 16/12/2026.
- Lançamento `/recebimentos/novo`: rótulo **Recebedor**. Ajuda: "A conta que recebeu. Não precisa ser um sócio indicado no cliente."
- `/configuracoes/aliases`: filtro Tipo com a opção **Variação do nome da conta**. 106 textos ativos. A coluna Tipo das variações continua **Variação do nome** (`ALIAS_KIND_LABELS`); o critério desta rodada pedia o filtro.
- `/configuracoes/aliases?status=inativos`: 1 texto inativo. "Pertence a: Titular dos Apelidos 4c1a4dba (conta inativa) · sócio Sócio dos Apelidos 4c1a4dba".
- `/configuracoes/aliases?tipo=variacao&status=todos`: o filtro fica em **Variação do nome da conta**. A variação "Forma do Nome 4c1a4dba" mostra **(conta inativa)** no dono.
- Texto vazio "Os apelidos e identificadores são cadastrados dentro de cada sócio, conta e cliente." não aparece na tela: a lista tem textos. Conferido em `alias-view.ts`.

## Matriz de testes

| ID | Cenário | Esperado | Obtido | Status | Evidência |
|---|---|---|---|---|---|
| E01 | Conflito de versão ao salvar conta | "Esta conta foi alterada enquanto você editava..." | Essa frase em `cadastro-errors.ts`; testes de erro e de ação esperam o mesmo | PASSOU | `cadastro-errors.ts`; `cadastro-errors.test.ts`; `recebedores/actions.test.ts` |
| E02 | Conflito ao inativar ou reativar conta | "Esta conta foi alterada por outra pessoa..." | As duas frases no código e nos testes | PASSOU | `cadastro-errors.ts`; `cadastro-errors.test.ts`; `receivers.test.ts` |
| E03 | Pix, conta bancária ou forma do nome repetidos | "... já está cadastrada na conta ..." | Frases com "na conta"; o e2e de contas espera "Esta chave Pix já está cadastrada na conta" | PASSOU | `cadastro-errors.ts`; `cad-receivers.e2e.test.ts` |
| E04 | Reativar com Pix ou conta já em uso | "... já está em uso pela conta ..." | Frase com "pela conta" | PASSOU | `cadastro-errors.ts`; `cadastro-errors.test.ts` |
| E05 | Lista de contas do sócio e contas ativas | "A lista de contas deste sócio mudou..."; "O sócio ainda tem contas ativas..." | As duas frases no código e nos testes de ação do sócio | PASSOU | `cadastro-errors.ts`; `socios/actions.test.ts` |
| E06 | Validação do esquema | "Escolha o sócio da conta."; "Identificador da conta inválido."; "Identificador de conta inválido." | As três frases em `schemas.ts`. O teste de esquema e o de ação cobrem "Escolha o sócio da conta." | PASSOU | `schemas.ts`; `schemas.test.ts`; `recebedores/actions.test.ts` |
| E07 | Busca dos textos antigos pedidos | Distinguir comentário, rota, chave de aviso e texto lido | Em `src/` e `tests/`, os textos lidos antigos desta lista não restam. Restam comentários, rotas `/recebedores` e chaves `aviso=recebedor-*`. "Esta conta foi alterada" aparece só no sentido novo | PASSOU | Busca em `src` e `tests` |
| A01 | Filtro de Apelidos | "Variação do nome da conta" | Opção do filtro na tela e em `ALIAS_KIND_OPTIONS`. O e2e de Apelidos espera esse texto na lista | PASSOU | Tela; `alias-view.ts`; `cad-aliases.e2e.test.ts` |
| A02 | Aviso de dono inativo | "(conta inativa)" | Na lista de inativos e na variação com dono inativo. O e2e espera a ordem "Titular ... (conta inativa) · sócio ..." | PASSOU | Tela; `alias-view.ts`; `alias-view.test.ts`; `cad-aliases.e2e.test.ts` |
| A03 | Texto vazio de Apelidos | "sócio, conta e cliente" | `ALIASES_EMPTY_TEXT` no código. A tela deste banco não chega ao estado vazio | RESSALVA | `alias-view.ts`; `aliases/page.tsx`. Tela não vista |
| R01 | Lançamento e ficha | Continuam com "Recebedor" | Lançamento: rótulo Recebedor. Ficha: "Recebedor: Sócio Exemplo A · Sócio Exemplo A" | PASSOU | Telas; `receipt-form.tsx`; `recebimentos/[id]/page.tsx` |
| R02 | Erros de competência | Continuam com "recebedor" | "Este recebedor está inativo."; "O sócio deste recebedor está inativo." | PASSOU | `competencia-errors.ts` |
| R03 | Rotas e chaves de aviso | `/recebedores` e `aviso=recebedor-*` | Endereços e chaves iguais. O texto do aviso já falava em conta na rodada anterior | PASSOU | `receiver-view.ts`; `partner-view.ts`; testes de ação |
| R04 | Bloco do formulário | Continua "Contas bancárias" | Legenda "Contas bancárias" no código. O e2e de contas espera esse texto no formulário novo | PASSOU | `account-list.tsx`; `cad-receivers.e2e.test.ts` |
| R05 | Tipos e Vitest | Passam | `tsc` código 0; 960 testes | PASSOU | Esta execução |
| R06 | E2e: frases de rótulo desta rodada | Suíte espera os textos novos | `cad-aliases` espera "Variação do nome da conta" e "(conta inativa)". `cad-receivers` espera "Inativar conta", "Conta inativa", "Reativar conta" e "já está cadastrada na conta". `cad-ux` espera títulos "Nova conta" e "Conta". Os 188 testes que passaram incluem essas afirmações de rótulo | PASSOU NO CÓDIGO | Arquivos e2e; saída da execução anterior desta sessão |
| R07 | E2e: 12 falhas | Classificar | As 12 são de acesso. Nenhuma afirmação de rótulo desta rodada falhou | PASSOU | Lista na seção seguinte |
| R08 | Dados locais preservados | Sem gravar, inativar ou reativar | Esta passagem só leu telas | PASSOU | Esta execução |
| R09 | Nomes fictícios | RAT-D019 | Sócios, titulares e clientes citados são fictícios | PASSOU | Tela; testes |

## Busca dos textos antigos

Pedido: "no recebedor", "pelo recebedor", "Este recebedor foi alterado", "Esta conta foi alterada" no sentido antigo, "lista de recebedores", "recebedores ativos", "Variação do nome de recebedor", "(recebedor inativo)", "sócio, recebedor e cliente", "Escolha o sócio do recebedor".

| Texto | Onde ainda aparece | Classificação |
|---|---|---|
| "no recebedor" / "pelo recebedor" | Relatórios antigos em `docs/`. Não em `src/` nem em `tests/` como texto lido | Documento histórico |
| "Este recebedor foi alterado" | Só em `docs/diagnostico/18-qa-contas-socio.md` e `17-seguranca-contas-socio.md` | Documento histórico |
| "Esta conta foi alterada" | `cadastro-errors.ts` e testes. Sentido novo, o desta rodada | Texto lido atual |
| "lista de recebedores" / "recebedores ativos" | Comentários em `schemas.ts`, `partner-view.ts`, `partner-active-control.tsx`, `actions.ts`, `partners.ts`, `error.tsx` | Comentário |
| "Variação do nome de recebedor" | Não aparece em `src/` nem em `tests/` | Trocado |
| "(recebedor inativo)" | Só em documentos antigos da CAD-001 e do QA 18 | Documento histórico |
| "sócio, recebedor e cliente" | Comentário em `alias-view.ts`. O texto lido é "sócio, conta e cliente" | Comentário |
| "Escolha o sócio do recebedor" | Não aparece. O esquema diz "Escolha o sócio da conta." | Trocado |

Rotas `/configuracoes/socios/.../recebedores/...`, o filtro `?recebedores=` e as chaves `aviso=recebedor-criado` (e as demais `recebedor-*`) permanecem. Não são o texto que a pessoa lê.

## Frases atuais que a sessão do sócio lê na falha

| Quando | Texto |
|---|---|
| Salvar, conflito de versão | "Esta conta foi alterada enquanto você editava. Suas alterações não foram salvas." |
| Inativar, conflito de versão | "Esta conta foi alterada por outra pessoa. A inativação não foi feita. Atualize a tela e tente de novo." |
| Reativar, conflito de versão | "Esta conta foi alterada por outra pessoa. A reativação não foi feita. Atualize a tela e tente de novo." |
| Identificador repetido | "Esta chave Pix já está cadastrada na conta {titular}, do sócio {nome}." (e as variantes de conta bancária e forma do nome) |
| Reativar com valor em uso | "Não foi possível reativar: ... já está em uso pela conta ..." |
| Sem tipo no detalhe | "Este item já está cadastrado em outra conta." |
| Forma do nome igual ao nome de outro sócio | "Este nome já é usado pelo sócio {nome}. Use um nome que identifique só esta conta." |
| Sócio dono inativo | "O sócio {nome} está inativo. Reative o sócio antes de cadastrar ou reativar uma conta." |
| Sócio da conta não encontrado | "O sócio desta conta não foi encontrado." |
| Sócio imutável | "O sócio de uma conta não pode ser trocado. Inative esta conta e cadastre outra." |
| Lista da inativação do sócio mudou | "A lista de contas deste sócio mudou. Confira a lista atualizada e confirme de novo." |
| Sócio ainda com contas ativas | "O sócio ainda tem contas ativas. Atualize a página, confira a lista e tente de novo." |
| Cadastro novo sem sócio | "Escolha o sócio da conta." |
| Identificador inválido ao inativar conta | "Identificador da conta inválido." |
| Identificador inválido na lista confirmada do sócio | "Identificador de conta inválido." |

## E2e: rótulos desta rodada e as 12 falhas

A suíte **não** foi reexecutada contra o `next dev` atual. A leitura abaixo usa os arquivos e2e e a saída da execução anterior desta sessão (188 passaram, 12 falharam).

### Frases de rótulo

Atualizadas:

- `tests/e2e/cad-aliases.e2e.test.ts`: "Variação do nome da conta"; "(conta inativa)".
- `tests/e2e/cad-receivers.e2e.test.ts`: "Inativar conta"; "Conta inativa"; "Reativar conta"; "Contas bancárias"; "Esta chave Pix já está cadastrada na conta" (e as frases irmãs).
- `tests/e2e/cad-ux.e2e.test.ts`: títulos "Nova conta" e "Conta".

O filtro de tipo `variacao` no e2e de Apelidos ainda procura o texto da coluna **Variação do nome**. Isso bate com `ALIAS_KIND_LABELS`, não com o filtro.

Os testes de rótulo que chegaram a rodar na execução anterior passaram: as 12 falhas estão só nos blocos de acesso.

### As 12 falhas

Classificação única: **suíte desatualizada em relação à leitura já existente de Operador e Sócio**. Nenhuma é defeito desta rodada de rótulos.

| # | Arquivo | Caso | O que a suíte espera | O que o sistema faz hoje |
|---|---|---|---|---|
| 1 | `acesso.e2e.test.ts` | Sócio entra, mas não recebe dados de negócio | "Acesso de sócio ainda não disponível" | Sócio com vínculo vê o Dashboard |
| 2 | `cad-aliases.e2e.test.ts` | operator recebe "Sem permissão" | Operador recusado em Apelidos | Operador lê Apelidos. A página recebida já mostra "Variação do nome da conta" |
| 3 | `cad-aliases.e2e.test.ts` | Sócio vê só a tela de acesso ainda não disponível | Tela antiga do Sócio | Sócio com vínculo não vê essa tela |
| 4 | `cad-receivers.e2e.test.ts` | operator recebe "Sem permissão" | Operador recusado na conta | Operador abre a página **Conta** |
| 5 | `cad-receivers.e2e.test.ts` | Sócio não vê recebedor | "Acesso de sócio ainda não disponível" | Sócio vê "Sem permissão" em `/recebedores/novo` |
| 6 | `cad-ux.e2e.test.ts` | operator não tem nenhum link para sócio | Zero links | Operador tem os links do detalhe do cliente |
| 7 | `cad-ux.e2e.test.ts` | quem não abre a página de escrita vê "Sem permissão" | Operador recusado também na lista de Sócios | Operador lê `/configuracoes/socios` |
| 8 | `cad-clients.e2e.test.ts` | Sócio não vê cliente | "Acesso de sócio ainda não disponível" | Sócio lê clientes, no mesmo recorte do Visualizador |
| 9 | `comprovantes.e2e.test.ts` | Sócio e usuário sem papel são recusados | 403 na URL assinada do Sócio | Sócio lê comprovante (200). `canReadProof("PARTNER")` é verdadeiro |
| 10 | `cad-partners.e2e.test.ts` | operator não vê dado de sócio | Operador sem dado de sócio | Operador lê a lista e o detalhe |
| 11 | `cad-partners.e2e.test.ts` | Sócio vê só a tela de acesso ainda não disponível | Tela antiga do Sócio | Sócio com vínculo não vê essa tela |
| 12 | `cad-partners.e2e.test.ts` | operator recebe "Sem permissão" e o menu não tem Sócios | Operador recusado | Operador lê Sócios; o menu tem Sócios |

A falha 9 não usa as frases "Sem permissão" nem "Acesso de sócio ainda não disponível". Continua sendo acesso: a suíte ainda recusa a leitura do Sócio, e o sistema já deixa o Sócio ler o comprovante.

## Regressão

Fora do caminho principal desta rodada:

- Lançamento e ficha do recebimento continuam com "Recebedor".
- Erros de competência continuam com "recebedor".
- Rotas `/recebedores`, `?recebedores=` e chaves `aviso=recebedor-*` não mudaram.
- O bloco "Contas bancárias" permanece.
- A coluna Tipo de Apelidos continua "Variação do nome"; o filtro passou a "Variação do nome da conta".
- Vitest completo: 960 testes, inclusive autorização, cadastros, comprovantes e recebimentos.
- Comentários internos ainda dizem "recebedor". Não são texto de tela.
- A leitura de Operador e de Sócio já existia antes desta rodada. Esta troca de texto não a criou. O e2e ainda descreve o acesso antigo.

## Bugs

Nenhum critério de aceite desta rodada falhou no código, no Vitest ou na sessão de Administrador.

### QA-E01 — E2e de acesso desatualizado

Severidade: **média** para a suíte; **nenhuma** para os rótulos desta rodada.

Passos: a execução anterior de `npm run test:e2e` contra `next start`, sem `db reset`.

Esperado pela suíte: Operador e Sócio recusados com "Sem permissão" ou "Acesso de sócio ainda não disponível"; Sócio sem URL assinada de comprovante.

Obtido: Operador lê Sócios, contas e Apelidos. Sócio com vínculo lê o Dashboard, clientes e comprovante. Sócio em `/configuracoes/socios` vê "Sem permissão", não a tela antiga de acesso.

Impacto: o e2e não fecha verde. Os rótulos novos não são a causa. A suíte não foi corrigida nesta passagem.

## Cobertura não realizada

| O que | Por quê |
|---|---|
| Texto vazio de Apelidos na tela | A lista deste banco tem textos. Esvaziar exigiria alterar dado que deve ser preservado. O texto foi lido em `alias-view.ts` |
| Provocar na tela cada frase de erro ao salvar, inativar ou reativar | Preservar o banco local. As frases foram conferidas no código, no Vitest e, no e2e anterior, nas duplicatas "já está cadastrada na conta" |
| Reexecutar `npm run test:e2e` | O pedido proibiu contra o `next dev` atual |
| `npm run db:test` | O pedido proibiu neste banco populado |
| Sessão de Operador, Visualizador ou Sócio nesta passagem | O pedido pedia a sessão de Administrador já aberta. O acesso desses papéis entra só na classificação das 12 falhas do e2e anterior |
| Afirmação unitária de `ALIASES_EMPTY_TEXT` e das duas frases de identificador inválido | `alias-view.test.ts` não importa o texto vazio. `schemas.test.ts` não afirma as duas frases de identificador. O código-fonte tem as três frases |

## Veredito

**APROVADO COM RESSALVAS**

Os erros, a validação e a página Apelidos desta rodada falam em conta. Recebimento, rotas, chaves de aviso e o bloco "Contas bancárias" permanecem. Tipos e Vitest passaram.

Ressalvas: o texto vazio de Apelidos não foi visto na tela deste banco; as falhas de gravação não foram provocadas na sessão; o e2e anterior ficou em 188/200 porque a suíte de acesso não acompanhou a leitura já existente de Operador e Sócio.

Não autoriza publicação.
