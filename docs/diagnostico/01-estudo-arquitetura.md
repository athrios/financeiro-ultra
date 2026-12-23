# Estudo de arquitetura — Financeiro Ultra

Data do estudo: 16/12/2026.  
Base lida: branch `main`, commit `6f48f95` (`docs: conferência do responsável aprovada (CAD-001)`).  
Autor: agente `arquiteto-sistema`. Este arquivo não é plano, não é diagnóstico executivo e não altera regra de negócio.

Como ler cada afirmação:

- **Fato:** está no arquivo citado (código, migration, teste, Brain ou registro de feature).
- **Inferência:** conclusão a partir desses arquivos, marcada como inferência.
- **Proposta:** recomendação deste estudo ou texto que o próprio repositório classifica como proposta ou rascunho. Não é decisão.

Decisão oficial é entrada `RAT-Dxxx` em `brain-mensalidades-rateio/11-Decisoes.md`. Ela prevalece sobre rascunho. Lacuna de regra = `DECISÃO PENDENTE`.

---

## 1. Escopo do estudo e o que ficou de fora

### 1.1 O que foi lido

1. Brain: `00-MOC.md`, `11-Decisoes.md` por inteiro, e os demais documentos o suficiente para separar o que o produto pede do que o código tem (`01` a `10`, `12`; `13` só o suficiente para ver que é rascunho de papéis de agente).
2. Features: `docs/features/FND-001-fundacao/` e `docs/features/CAD-001-socios-e-clientes/` — plano (cabeçalho, escopo, decisões, matriz, handoffs), implementação (marcos e status), segurança, QA e relatório.
3. `README.md`, `render.yaml`, rotas em `src/app/`, domínio em `src/domain/`, servidor em `src/server/`, migrations em `supabase/migrations/`, testes em `src/**/*.test.ts`, `supabase/tests/database/` e `tests/e2e/`.
4. Legado citado pela RAT-D012: `docs/legado/07-10/` (README e o fato de estar fora de `tsc`, ESLint e Vitest).

### 1.2 O que ficou de fora

- A pasta `.acessos/` não foi lida nem citada no conteúdo.
- Nenhum painel (Render, Supabase, GitHub) foi aberto. Estado de deploy, Site URL, SMTP e schema do banco hospedado **não** foram verificados aqui.
- As suítes não foram reexecutadas em 16/12/2026. Os números de teste abaixo são os do último registro independente, não uma medição nova.
- Os planos `01-plano.md` (FND e CAD), a modelagem e o `03-ui-ux.md` não foram transcritos linha a linha. O estado abaixo usa o veredito final de cada registro, confrontado com o código e as migrations que estão na `main`.
- Há alterações não commitadas fora do produto (`CLAUDE.md`, documentos de orquestração e os agentes `arquiteto-sistema` / `plano-continuidade`). Este estudo não as trata como comportamento do sistema. `src/`, `supabase/`, `docs/features/`, o Brain, o `README.md` e o `render.yaml` estão limpos nesse commit.

### 1.3 Fato do responsável usado aqui

Em 16/12/2026 o responsável pelo produto testou as telas já aplicadas e confirmou que estão funcionais. Isso é verificação dele. Este estudo não reabre essas telas como defeito funcional. Código, dados, testes e decisões continuam sujeitos a evidência de arquivo.

Há uma verificação anterior, registrada no próprio repositório: em 28/11/2026 o responsável executou o roteiro de 29 passos da CAD-001 e respondeu "Teste realizado e aprovado" (`docs/features/CAD-001-socios-e-clientes/06-qa.md`, seção 15).

---

## 2. Mapa do sistema

### 2.1 O que o produto é

**Fato.** Sistema de mensalidades com rateio gerencial pós-recebimento. Registra quem pagou, quem recebeu e quem tem o direito econômico. Não movimenta dinheiro (RAT-D001; `brain-mensalidades-rateio/00-MOC.md`). Empresa única, sem `organization_id` (RAT-D010). No sistema, a Parte do Brain chama-se **Sócio** (RAT-D017). A divisão é sempre 1/n entre os sócios indicados no cliente (RAT-D015). Não há percentual armazenado.

**Fato.** O nome do produto é Financeiro Ultra (RAT-D013). Hospedagem da aplicação: Render, região Virginia, publicação manual, Blueprint em `render.yaml` (RAT-D022). Banco: Supabase, região decidida São Paulo (RAT-D018). A região do projeto hospedado não foi conferida neste estudo.

### 2.2 Camadas

| Camada | Onde | Papel observado |
|---|---|---|
| Rotas e ações | `src/app/` | App Router em três grupos: `(public)`, `(auth-flow)`, `(app)`. Server Actions de auth e de cadastro. Route handlers só de comprovante. |
| Componentes | `src/components/shell/`, `src/components/auth/`, `src/components/ui/`, formulários em `src/app/(app)/**/_components/` | Shell, navegação, estados de acesso, formulários. Não calculam rateio. |
| Domínio puro | `src/domain/shared/`, `src/domain/documents/`, `src/domain/cadastros/` | Dinheiro em centavos, maior resto, divisão 1/n, CPF/CNPJ, limites e textos de cadastro. Sem banco e sem Next. |
| Servidor | `src/server/` | Sessão, autorização de experiência, cadastros, comprovantes. A barreira de dados é o banco. |
| Infra de app | `src/lib/`, `src/proxy.ts` | Ambiente, papéis, navegação, logger, cabeçalhos, sessão Supabase. O `proxy` só renova a sessão (`updateSession`). |
| Persistência | `supabase/migrations/`, `supabase/seed.sql` | PostgreSQL, RLS, funções. Seed local só com dados fictícios. |
| Legado | `docs/legado/07-10/` | Referência. Fora do caminho de build e de teste. |

**Fato.** `src/proxy.ts` chama `updateSession` em quase todas as rotas. O layout autenticado (`src/app/(app)/layout.tsx`) relê sessão e perfil a cada renderização. Comentário do layout: o proxy é checagem otimista; o RLS decide o acesso a dados.

**Fato.** Não há `organization_id`, coluna de percentual, nem as palavras "Indicador" ou "Empresa" em `src/` (busca neste estudo). O vocabulário ativo é Sócio, Cliente, Recebedor.

### 2.3 Rotas

Grupos e checagem de caminho: `src/lib/route-access.ts`.

| Caminho | Grupo | Estado no código | Quem o menu mostra |
|---|---|---|---|
| `/login`, `/recuperar-senha` | público | Fluxo real | — |
| `/auth/confirm`, `/definir-senha` | fluxo de auth | Fluxo real. O token só é trocado no clique (`src/app/(auth-flow)/auth/confirm/`) | — |
| `/` | app | Tela real, vazia de propósito | Administrador, Operador, Visualizador |
| `/clientes`, `/clientes/novo`, `/clientes/[id]`, `/clientes/[id]/editar` | app | Cadastro real (CAD-001) | Os três papéis leem; só o Administrador grava |
| `/configuracoes/socios` e detalhe, edição, recebedores | app | Cadastro real | Só Administrador |
| `/configuracoes/aliases` | app | Lista real, só leitura | Só Administrador |
| `/competencias` | app | Placeholder "Módulo ainda não disponível" | Os três papéis |
| `/recebimentos` | app | Placeholder | Os três papéis |
| `/importar-comprovantes` | app | Placeholder. A API de upload existe à parte | Administrador e Operador |
| `/pendencias` | app | Placeholder | Os três papéis |
| `/apuracao` | app | Placeholder | Os três papéis |
| `/compensacoes` | app | Placeholder | Os três papéis |
| `/configuracoes/usuarios` | app | Placeholder | Só Administrador |
| `/configuracoes/parametros` | app | Placeholder | Só Administrador |
| `POST /api/comprovantes` | API | Upload real, sem tela | Administrador e Operador |
| `GET /api/comprovantes/[id]/url` | API | URL assinada de 60 s (`PROOF_SIGNED_URL_TTL_SECONDS`) | Administrador, Operador e Visualizador |

Fonte da navegação: `NAV_ITEMS` em `src/lib/navigation.ts`. `available: false` mostra o selo "Em breve" e a página usa `ModulePage` (`src/components/shell/module-page.tsx`). O Dashboard está `available: true`, mas `src/app/(app)/page.tsx` declara que, na fundação, é só um estado vazio: não lê dado de negócio.

O papel Sócio não entra no menu. O layout mostra "sem escopo" e não consulta dado de negócio (`src/app/(app)/layout.tsx`, comentário da P-02b).

### 2.4 Autenticação e papéis

**Fato.** Acesso só por convite. Não há cadastro público na aplicação. Fluxos no `README.md`: convite → `/auth/confirm` → `/definir-senha`; recuperação pelo mesmo caminho; login em `/login`; `?next=` só aceita caminho interno (`src/lib/safe-redirect.ts`).

**Fato.** Enum `app_role`: `ADMINISTRATOR`, `OPERATOR`, `VIEWER`, `PARTNER` (`supabase/migrations/20261023000100_base.sql`). Rótulos em `src/lib/roles.ts`: Administrador, Operador, Visualizador, Sócio.

**Fato.** `profiles.role` é a fonte do papel. `NULL` significa sem papel: a pessoa autentica e vê "Sem acesso ativo". `partner_id` é obrigatório quando o papel é `PARTNER` e opcional nos outros (`supabase/migrations/20261023000300_access.sql`). Um perfil nasce sem papel no trigger `private.handle_new_user`.

Funções de autorização no banco:

- `private.is_admin()` — Administrador.
- `private.can_operate()` — Administrador e Operador.
- `private.can_read_business()` — Administrador, Operador e Visualizador. O comentário no SQL diz que `PARTNER` fica de fora até a P-02b.
- `private.current_partner_id()` — existe; a modelagem da FND registra que nenhuma política da fundação a usa para liberar leitura (P-02b).
- `private.bootstrap_first_admin` e `private.set_user_access` — procedimentos de acesso, não são tela.
- `private.require_admin()` — primeira checagem das funções de escrita de cadastro (migration `20261125000100_cad_base.sql`).

**Fato.** A experiência repete a regra e não a substitui. `src/server/authorization.ts` e `src/server/cadastros/authorize.ts` dizem isso. `authorizeAdmin()` só deixa passar `ADMINISTRATOR`; a função no banco chama `require_admin()` de novo.

Matriz vigente dos cadastros (plano CAD-001, seção 6, e funções acima):

| Ação | Administrador | Operador | Visualizador | Sócio |
|---|---|---|---|---|
| Ver e gravar sócios, apelidos de sócio, recebedores e identificadores | sim | não | não | não |
| Ver a lista de apelidos (`/configuracoes/aliases`) | sim | não | não | não |
| Listar e ver clientes, documento completo, sócios indicados | sim | sim | sim | não |
| Gravar cliente, indicações e apelidos de cliente | sim | não | não | não |
| Enviar comprovante pela API | sim | sim | não | não |
| Ler comprovante por URL assinada | sim | sim | sim | não |
| Ler `audit_logs` | sim (só pelo banco; não há tela) | não | não | não |
| Módulos operacionais (competência, recebimento, apuração, compensação) | placeholder | placeholder | placeholder | sem escopo |

**Fato registrado no plano, não é decisão nova.** A leitura de `partners` por Operador e Visualizador existe para o nome aparecer no cliente. Recebedores e apelidos de sócio ficam negados a esses papéis. O plano da CAD avisa que a feature de Recebimentos precisa rever se o Operador passa a ler recebedores, porque o lançamento manual escolhe o recebedor (`docs/features/CAD-001-socios-e-clientes/01-plano.md`, seção 6). Abrir essa leitura não está decidido.

**Fato.** Gestão de usuários pela aplicação não existe (página placeholder). Convite e papel seguem o painel do Supabase mais `scripts/sql/bootstrap-first-admin.sql` e `private.set_user_access`. Isso corresponde à pendência P-24, que o plano da FND deixou para uma feature de usuários.

### 2.5 Persistência que existe

Migrations na ordem em que o `db reset` as aplica. Nenhuma outra pasta de migration entra nesse caminho (o legado está em `docs/legado/07-10/supabase/migrations/`).

Fundação (23/10/2026):

| Arquivo | O que cria |
|---|---|
| `20261023000100_base.sql` | Schema `private`, enums, `normalize_alias`, `to_money`, bloqueio de mutação e de `TRUNCATE` |
| `20261023000200_audit.sql` | `audit_logs` append-only, contexto de auditoria |
| `20261023000300_access.sql` | `partners` mínimo, `profiles`, papéis, bootstrap, `set_user_access` |
| `20261023000400_proof_files.sql` | `proof_files`, bucket privado `proofs`, `register_proof_file`, `complete_proof_file_upload` |
| `20261023000500_privileges.sql` | Revoga o amplo e concede só o necessário. `anon` sem privilégio em `public` |

Cadastros (25/11/2026):

| Arquivo | O que cria |
|---|---|
| `20261125000100_cad_base.sql` | Enums `receiver_identifier_type` e `client_alias_type`; CPF/CNPJ; `require_admin`; `assert_version` |
| `20261125000200_cad_tables.sql` | `partner_aliases`, `receivers`, `receiver_identifiers`, `clients`, `client_aliases`, `client_partners`, guardas, RLS |
| `20261125000300_cad_partner_receiver_rpcs.sql` | `save_partner`, `set_partner_active`, `save_receiver`, `set_receiver_active` |
| `20261125000400_cad_client_rpcs.sql` | `save_client`, `set_client_active`, `search_clients`, `search_aliases` |

Tabelas de negócio presentes:

- `partners` — nome, `active`. Sem documento e sem percentual (RAT-D025, RAT-D015).
- `partner_aliases` — apelido de nome. Sem tipo.
- `receivers` — `partner_id` obrigatório e imutável, `holder_name`, `active` (RAT-D023).
- `receiver_identifiers` — `NAME_VARIANT`, `PIX_KEY` ou `BANK_ACCOUNT`. Sem documento do titular.
- `clients` — razão social, nome fantasia, documento canônico opcional (CPF 11 ou CNPJ), `default_monthly_value numeric(14,2)` maior que zero, `notes`, `active`.
- `client_aliases` — `NAME` ou `DOCUMENT`.
- `client_partners` — par cliente–sócio, `active`. Sem percentual, peso ou vigência. O comentário da tabela diz que a divisão é 1/n pelas linhas ativas.
- `profiles`, `audit_logs`, `proof_files`.

**Fato.** Não existem tabelas de competência, recebimento, alocação (`receipt_allocations`), compensação ou liquidação. Busca por esses conceitos no código ativo não acha persistência. O Brain ativo as pede (`06-Dados.md` é rascunho de nomes; as regras estão em `03`, `07` e `09`, que estão ativos).

Escrita de cadastro: as funções públicas de gravação são `SECURITY DEFINER` e chamam `require_admin()` antes de mudar dado. `search_clients` e `search_aliases` são `SECURITY INVOKER`: a linha que volta depende do RLS. O comentário de `search_aliases` diz que só o Administrador recebe linhas, porque o RLS de sócio, recebedor e identificador já é de administrador, e a parte de clientes também é cortada nessa função.

Inativação no lugar de exclusão: triggers `prevent_mutation` / `prevent_truncate` nas tabelas de cadastro. Cliente ativo exige ao menos uma indicação ativa (trigger diferido; hint `CLIENT_WITHOUT_PARTNER`). Sócio indicado em qualquer cliente, ativo ou inativo, não é inativado (`PARTNER_HAS_CLIENTS`). Inativar o sócio inativa os recebedores ativos na mesma operação. Reativar o sócio não reativa os recebedores. Identificadores do recebedor **continuam ativos** quando o recebedor é inativado (comentário da função na migration `0300`; handoff SEG-CAD-08).

Concorrência: `assert_version` recusa gravar por cima de `updated_at` antigo (`STALE_VERSION`).

Limites de itens ativos (RAT-D026), espelhados em `src/domain/cadastros/limits.ts` (`LIST_LIMITS`) e no banco (`private.cad_list_limit`, citado por esse arquivo e pelo teste `limits-sql.test.ts`):

- sócio: 2 apelidos;
- cliente: 2 apelidos de nome e 2 de documento;
- recebedor: 30 variações de nome, 10 chaves Pix, 10 contas.

Contam itens ativos e distintos. O cadastro não apaga. Com a lista cheia, incluir ou reativar exige inativar outro antes.

### 2.6 Auditoria

**Fato.** `audit_logs` é append-only (`kind` `ROW_CHANGE` ou `EVENT`). Guarda antes/depois, autor, papel, origem (`UI`, `IMPORT`, `SYSTEM`, `SCRIPT`, `DIRECT`), `correlation_id`, `reason`. UPDATE, DELETE e TRUNCATE da trilha são bloqueados (`supabase/migrations/20261023000200_audit.sql`).

**Fato.** RAT-D021 está no código: `private.set_audit_context` grava o motivo quando informado e converte motivo vazio em ausência de motivo. A ação não é bloqueada por falta de motivo.

**Fato.** Leitura da trilha: política de administrador (modelagem da FND e QA da CAD, item B3-08). Não há tela de auditoria. A CAD deixou isso fora de escopo (plano, seção 3.2).

**Fato.** Documento de cliente, chave Pix e conta entram em `previous_data` / `new_data` sem redação. A modelagem chama isso de escolha (RAT-D023 "ver completo"; redação ficaria para a P-20). O logger de aplicação redige CPF, CNPJ e chaves sensíveis em log técnico (`src/lib/logger.ts`); a trilha do banco é outro canal.

### 2.7 Comprovantes

**Fato.** API sem tela de importação. `POST /api/comprovantes` exige Administrador ou Operador, multipart com campo `file`, limite de corpo, e valida tipo e hash no servidor (`src/server/proofs/`). Tipos aceitos na tabela: `application/pdf`, `image/jpeg`, `image/png`. Tamanho máximo na constraint: 4 MiB. O comentário da migration chama esse teto de provisório (P-15).

Fluxo em duas fases, descrito no topo de `20261023000400_proof_files.sql`: o route handler calcula o SHA-256; `register_proof_file` deduplica pelo hash e define o caminho; o upload vai ao bucket `proofs`; `complete_proof_file_upload` marca `STORED`. O mesmo comentário diz que o banco confere caminho, tamanho e tipo declarado, e não confere o conteúdo (R-D18). A segurança da FND registrou o caminho direto pela API com hash falso como risco residual aceito pela RAT-D020 (SEG-E45-03 corrigido no caminho do servidor; SEG-E8B-02 aceito).

Colunas de extração existem e nascem em `NOT_REQUESTED`: `extraction_status`, `raw_extraction`, `confidence_score`, `extracted_at`. Não há código de OCR nem fila de pendências. RAT-D008 (leitura sugere, ambiguidade exige revisão) continua sem implementação. O provedor é a P-16.

### 2.8 Dinheiro e divisão 1/n

**Fato.** `src/domain/shared/money.ts` trabalha em centavos inteiros. Recusa mais de duas casas em vez de arredondar. O banco usa `numeric(14,2)` e `private.to_money` também recusa excesso de casas.

**Fato.** `splitEqually` (`src/domain/shared/equal-split.ts`) divide um total inteiro em pesos iguais, soma exata, diferença máxima de 1 centavo, desempate estável. O comentário cita a RAT-D015 e diz que a função não conhece interface, banco nem o código antigo. `equalDisplayPercentages` é só para exibição.

**Fato.** `describeEqualDivision` (`src/domain/cadastros/division.ts`) só monta o texto da tela ("3 sócios · divisão igual: 1/3…"). Não grava percentual e não calcula valor por sócio.

**Fato.** `splitEqually` só é chamada em `equal-split.test.ts`. Nenhum recebimento a usa, porque recebimento não existe. A prévia 1/n da tela de cliente é texto derivado da contagem (QA da CAD, cenário M-01 de dinheiro: nenhuma coluna de percentual).

### 2.9 Legado (RAT-D012)

**Fato.** `docs/legado/07-10/README.md`: o que foi construído em 07/10/2026 foi movido para lá e não deve ser aplicado. Motivos registrados: vocabulário "Indicador", percentuais, papéis `ADMIN_FINANCEIRO` e `SOCIO`, competência aberta/fechada.

**Fato.** A pasta está em `exclude` de `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts` e `vitest.e2e.config.mts`. Nenhum import do legado foi achado no estudo do código ativo. `src/domain/shared` (dinheiro, percentual, maior resto, 1/n) permaneceu ativo de propósito.

**Inferência.** O legado não participa do caminho de execução, de teste nem de `db reset`. Reaproveitar a ideia da divisão inteira já aconteceu em `apportion` / `splitEqually`. Copiar o código antigo de volta reintroduziria regra revogada.

### 2.10 Ambientes e publicação

**Fato.** `render.yaml`: serviço web `financeiro-ultra`, Node, região `virginia`, plano `free`, `autoDeployTrigger: off`, health check `/login`, build `npm ci && npm run build`, start `npm run start:render`. Variáveis com valor: `APP_ENV=production`, `LOG_LEVEL=info`. URL e chave publicável do Supabase entram pelo painel (`sync: false`). Não há chave secreta no arquivo.

**Fato.** `vercel.json` existe. O `README.md` o declara obsoleto, só referência, sem efeito no Render. A RAT-D016 (Vercel) foi revisada pela RAT-D022 só quanto à hospedagem. Stack e Supabase continuam.

**Fato.** O `README.md` descreve a ordem publicação: migration primeiro, deploy manual depois. Enquanto o GitHub Actions estiver parado por cobrança da conta (plano FND, revisão 11), o responsável aplica a migration pelo CLI. O workflow `.github/workflows/migrations.yml` volta a ser o caminho quando o Actions funcionar. Segredos ficam no GitHub, não no repositório. Este estudo não confirma se o Actions já voltou.

**Fato.** App local na porta 3001. `seed:dev` só aceita Supabase em `127.0.0.1` ou `localhost`. Usuários fictícios `@example.com`. A senha não está no código (`DEV_SEED_PASSWORD` ou senha aleatória impressa na hora).

---

## 3. Estado por capacidade

Legenda: **entregue** = existe e o registro de QA/segurança fecha a capacidade; **parcial** = há peça (tabela, API, primitiva ou placeholder) sem o fluxo do Brain; **ausente** = o Brain pede e o código não tem.

### 3.1 Fundação (FND-001)

Plano aprovado em 22/10/2026, revisão 12 em 25/11/2026 (`docs/features/FND-001-fundacao/01-plano.md`). O cabeçalho desse plano ainda descreve a E9 como branch `fnd-001/e9`. **Fato de git:** o commit `d045da5` (Render, Next e zod) está na `main`, antes da CAD-001. O cabeçalho do plano está atrás do git.

| Capacidade | Estado | Evidência |
|---|---|---|
| Login, convite, definir senha, recuperar senha, sair | Entregue | Rotas em `src/app/(public)` e `(auth-flow)`; QA da FND (E5, E7/E8, revalidação aprovada em 23/10/2026) |
| Papéis no banco, negar por padrão, último administrador protegido | Entregue | `0300_access.sql`; pgTAP `03_profiles`, `04_bootstrap` |
| Shell, navegação, estados "sem acesso" e "sem permissão" | Entregue | `src/components/shell/`, `NAV_ITEMS` |
| Auditoria append-only e motivo opcional | Entregue | `0200_audit.sql`; RAT-D009 e RAT-D021 |
| Comprovante por API, bucket privado, URL assinada | Entregue como API | E7; `tests/e2e/comprovantes.e2e.test.ts`. Sem tela |
| Divisão 1/n em centavos | Entregue como função pura | `splitEqually`. Sem uso de negócio |
| CI local descrita; Actions na época da E9 parado | Parcial | Plano revisão 11; `README.md`. Não reconfirmado em 16/12 |
| Hospedagem Render | Código e Blueprint entregues | `render.yaml`. Deploy real e painéis: pendência de evidência SEG-E9B-08, não reaberta aqui |
| Dashboard com totais, saldos e compensações | Ausente | A rota existe e está vazia de propósito |
| Usuários e parâmetros na aplicação | Ausente | Placeholders. P-24 |
| OCR, fila de pendências | Ausente | Colunas reservadas. P-16, RAT-D008 |

Registro de segurança da E9b (25/11/2026): não bloqueia o deploy de teste com dados fictícios. Dados reais presos à P-05c2. Repositório público aceito pelo responsável (SEG-E9B-05). QA da E9: aprovado, sem bug crítico, alto ou médio (`06-qa.md` e `07-relatorio-e9-render.md`).

Os números daquele QA (290 unitários, 237 pgTAP, 48 e2e) são anteriores à CAD-001. Não descrevem o repositório de hoje.

### 3.2 Cadastros (CAD-001)

Plano aprovado no G0 (25/11/2026). Relatório: `docs/features/CAD-001-socios-e-clientes/07-relatorio.md` (28/11/2026).

**Fato de git.** A feature está na `main`: `b6ea1cb` (código, banco e testes), `2f26995` (documentação e RAT-D023 a RAT-D026), `7504b2c` (relatório), `6f48f95` (registro da conferência). O relatório ainda diz, na seção 3, que a `main` não tinha mudado e que o merge estava autorizado e por fazer. Essa frase descreve o momento anterior a esses commits. Não descreve a `main` de 16/12/2026.

| Capacidade | Estado | Evidência |
|---|---|---|
| Sócio: nome, até 2 apelidos, sem CPF/CNPJ, inativar/reativar | Entregue | RAT-D025, RAT-D026; telas em `src/app/(app)/configuracoes/socios/` |
| Recebedor sempre de um sócio, identificadores, limites | Entregue | RAT-D023, RAT-D026 |
| Cliente: CPF ou CNPJ opcional e único, inclusive contra inativo; CNPJ alfanumérico; mensalidade obrigatória; ao menos um sócio se ativo | Entregue | RAT-D024, RAT-D025 |
| Aviso de nome parecido, sem bloquear | Entregue | RAT-D024 |
| Troca de sócios "a partir de agora", com evento `PARTNERS_CHANGE` | Entregue no cadastro | RAT-D025. O efeito sobre recebimento passado não tem o que preservar: recebimento não existe. O snapshot da RAT-D006 continua ausente |
| Divisão exibida como 1/n | Entregue como texto | `division.ts` |
| Lista de apelidos para reconhecimento | Entregue como consulta | `/configuracoes/aliases` |
| Importação de clientes por planilha | Ausente | Fora de escopo da CAD (plano 3.2). Brain `01` e `04` Fluxo 2 ainda citam planilha. Roadmap fase 3 é rascunho |
| Busca por semelhança (`pg_trgm`) | Ausente | Fora de escopo. Duplicidade compara nome normalizado exato |
| Exclusão física | Recusada de propósito | RAT implícita na regra de inativar (plano R-G01; triggers) |
| Data de vigência da composição de sócios | Ausente de propósito | RAT-D025: vale a partir da alteração, sem vigência |
| Ferramenta para tirar um sócio de muitos clientes de uma vez | Ausente | U-C11 no relatório. `DECISÃO PENDENTE` se vale construir |

QA (`06-qa.md`, veredito final da seção 15, 28/11/2026): **aprovado com ressalvas**. Sem bug aberto crítico, alto ou médio. Suíte da rodada 4d: pgTAP 1272/1272, unitários 932 em 50 arquivos, e2e 200/200 em 10 arquivos, lint, tipos, build e checagem de segredo no pacote. Conferência no navegador fechada nessa data. Ressalvas que o próprio QA deixou: valores de exemplo antigos no histórico público do Git; QA-CAD-09 (aviso de console só em `npm run dev`, código da fundação); observação de tempo do e2e de acesso já elevada para 90 s.

Segurança (`05-seguranca.md`, rodadas até a 4c, e o relatório): **liberado**, sem achado crítico, alto, médio ou baixo aberto no fechamento. Permanecem informativos. Os que importam para a próxima feature estão na seção 7 e na seção 8.

**Fato.** O relatório diz que as 4 migrations da CAD não tinham sido aplicadas no Supabase hospedado em 28/11/2026, e que a E11 (aplicar e publicar) depende do responsável. Não há registro posterior no repositório dizendo que isso ocorreu. A verificação de telas de 16/12/2026 não identifica o ambiente (local ou hospedado). **Inferência:** o schema hospedado não deve ser presumido igual à `main`.

### 3.3 O que o Brain ainda pede e o código não tem

Documentos ativos, salvo indicação de rascunho.

| Pedido | Fonte | No código |
|---|---|---|
| Todo recebimento confirmado pertence a uma competência | RN-002; RAT-D003; `09` | Ausente |
| Estados aberta, em conferência, apurada, liquidada; reabertura pelo administrador com motivo opcional | `09`; RAT-D021 | Ausente. Quem move cada transição, além do texto do `09`, é P-21 |
| Lançamento manual: competência, cliente, valor, data, recebedor | RN-006; Fluxo 3 | Ausente. A tela é placeholder |
| No mesmo fluxo, calcular os direitos econômicos e guardar a alocação | Fluxo 3 passo 7; motor `07` etapa 3; RAT-D006 | A função `splitEqually` existe. Não há onde gravar |
| Saldo = recebido − devido; soma dos saldos fecha em zero, ressalvada diferença de centavo | RN-010, RN-011; motor etapa 4 | Ausente |
| Compensações entre sócios, feitas fora do sistema; o administrador confirma | RN-012; RAT-D001; RAT-D007 | Ausente. Critério de minimização é P-22 |
| Liquidação só com compensações concluídas ou justificadas; imutabilidade depois; correção por reabertura | RN-013, RN-014; `09` | Ausente |
| Snapshot da apuração na liquidação | `09` | Ausente. É outro snapshot, além do snapshot por recebimento da RAT-D006 |
| Recebimento por comprovante com sugestão e revisão humana | RN-007; RAT-D008; Fluxo 4; `08` (rascunho) | API de arquivo entregue. Extração, score e fila ausentes. P-16 |
| Duplicidade de comprovante por hash, valor, data, cliente, recebedor, TXID, EndToEnd | RN-008 | Só o hash está garantido (`proof_files.sha256` único). O resto não tem recebimento |
| Dashboard por competência e consolidado; apuração; lista de compensações; histórico de liquidação | `01` saídas; `05` módulos | Só o estado vazio do Dashboard |
| Importação de clientes por planilha | `01`; Fluxo 2 passo 1; `05` | Ausente. Fora da CAD |
| Configurações: usuários e parâmetros | `05` | Placeholders. "Regras de divisão" foi retirada pela RAT-D015; o menu não a tem |
| Login do sócio com escopo próprio | RAT-D011 | Login existe. Escopo é P-02b. Hoje nega tudo |

**Fato.** `06-Dados.md`, `08-Importacao-e-Leitura-de-Comprovantes.md`, `10-Seguranca-e-Auditoria.md`, `12-Roadmap.md` e `13-Agentes.md` estão com `status: draft`. O plano da FND manda tratá-los como insumo, não como decisão. O `06` ainda lista `parts.default_percentage` e `client_parts.custom_percentage`; a nota de 22/10/2026 diz que esses campos deixaram de existir. O código segue a nota e a RAT-D015, não o esboço antigo.

**Fato.** O `12-Roadmap.md` (rascunho) coloca na fase 1, além do que já existe, competências e recebimentos manuais; na fase 2, alocação, apuração, dashboard e compensações; na fase 3, planilha e comprovantes; na fase 4, liquidação; na fase 5, auditoria fina e reabertura. Auditoria da fundação e dos cadastros já existe, adiantada em relação a esse rascunho. O rascunho não escolhe a próxima feature.

---

## 4. Decisões oficiais e o código

| ID | Regra vigente | No código em 16/12/2026 |
|---|---|---|
| RAT-D001 | Split gerencial; o sistema não movimenta dinheiro | Cumprida por ausência de integração de pagamento. Também não há apuração |
| RAT-D002 | Pagador, recebedor e beneficiário separados | Cumprida no cadastro: cliente, `receivers`, `partners`. Não há entidade "pagador" além do cliente e do apelido-documento |
| RAT-D003 | Apuração e liquidação dentro de uma competência | Não implementada. Não há competência |
| RAT-D004 | Percentual padrão por parte | **Revogada** pela RAT-D015. O código não tem percentual. Cumpre a revogação |
| RAT-D005 | O cliente define quem participa | Cumprida em `client_partners`. A normalização proporcional foi retirada pela RAT-D015; o código não a faz |
| RAT-D006 | Cada recebimento grava o percentual efetivo; o passado não muda | Não implementada. A troca de sócios do cliente já é auditada (`PARTNERS_CHANGE`) e o texto da tela diz que vale a partir de agora |
| RAT-D007 | Compensação fora do sistema; o administrador confirma | Não implementada |
| RAT-D008 | Leitura de comprovante sugere; ambiguidade vai para revisão | Compatível e não feita. Colunas de extração reservadas |
| RAT-D009 | Alteração financeira relevante é auditável | Cumprida para perfil, sócio, recebedor, cliente, comprovante. Entidades financeiras ainda não existem |
| RAT-D010 | Empresa única, sem `organization_id` | Cumprida |
| RAT-D011 | Administrador, Operador, Visualizador e login de sócio | Cumprida. O que o sócio vê é P-02b; o código nega |
| RAT-D012 | Linha de base nova; código antigo só como referência; nada se apaga sem aprovação | Cumprida. Legado arquivado, não apagado |
| RAT-D013 | Nome Financeiro Ultra | Cumprida na interface e no `render.yaml` |
| RAT-D014 | Repositório GitHub | Cumprida. O repositório é público por decisão posterior do responsável (SEG-E9B-05, 25/11/2026), não por uma RAT nova |
| RAT-D015 | Sempre 1/n entre os sócios indicados; sem divisão própria por cliente | Cumprida no cadastro e na primitiva. O rateio monetário não roda sobre recebimento |
| RAT-D016 | Stack Next, TypeScript, Supabase, Tailwind, shadcn. Hospedagem era Vercel | Stack cumprida. Hospedagem **revisada** pela RAT-D022 |
| RAT-D017 | Parte = Sócio. Tipo do cliente na tela: "CPF" ou "CNPJ"; sem documento, sem tipo | Cumprida no código ativo |
| RAT-D018 | Banco em São Paulo | Decisão registrada. O projeto hospedado não foi conferido neste estudo |
| RAT-D019 | Seeds, testes e exemplos só com nomes fictícios | Cumprida no seed ativo (`Sócio Exemplo A/B/C`, `Cliente Modelo Ltda`, `@example.com`, CNPJ `EX0…`). Valores antigos podem permanecer em commits anteriores (SEG-CAD-15). Reescrever o histórico não é recomendado pela segurança e não há decisão de fazê-lo |
| RAT-D020 | Uso interno: login por convite, papéis no banco, auditoria, comprovante privado, segredo fora do código. Sem CAPTCHA, limite próprio de login, CSP extra nem e-mail de aviso | Cumprida no que existe. Cabeçalhos de segurança existem em `src/lib/security-headers.ts` no nível que a fundação adotou (CSP com `unsafe-inline` por limitação do Next com cache; registrado como D-E5-02) |
| RAT-D021 | Motivo opcional; auditoria obrigatória | Cumprida em `set_audit_context` e nas RPCs de cadastro |
| RAT-D022 | App no Render, Virginia, `render.yaml`, publicação manual | Cumprida no repositório. Trechos de documento ainda falam em Vercel; ver seção 7 |
| RAT-D023 | Todo recebedor pertence a um sócio. Titular obrigatório. Variação, Pix e conta opcionais. Sem documento do titular. Leitura sem máscara | Cumprida |
| RAT-D024 | Cliente CPF ou CNPJ, documento opcional e único, CNPJ alfanumérico, aviso de duplicidade sem bloqueio | Cumprida. Busca de documento por prefixo, não por trecho do meio (resposta do responsável em 27/11/2026, R-C17 no plano) |
| RAT-D025 | Inativação de sócio, cliente ativo com sócio, mensalidade maior que zero, troca a partir de agora, sócio sem documento | Cumprida nos cadastros |
| RAT-D026 | Limites 2 / 2+2 / 30 / 10 / 10, só itens ativos | Cumprida em `LIST_LIMITS` e no banco |

Não foi achada divergência em que o código ativo contradiga uma RAT vigente. O que falta é capacidade ainda não construída, ou documento atrasado em relação à RAT.

---

## 5. Testes existentes e o que cobrem

**Fato.** Este estudo não reexecutou as suítes. A última medição independente registrada é a rodada 4d da CAD, revalidada no `06-qa.md` (e o relatório de 28/11/2026): pgTAP 1272/1272, unitários 932 em 50 arquivos, e2e 200/200 em 10 arquivos. O `README.md` ainda diz "6 arquivos / 237 testes" de banco. Isso está desatualizado: há 12 arquivos em `supabase/tests/database/`.

Os e2e não usam navegador. São HTTP contra `next start` e o Supabase local (`tests/e2e/acesso.e2e.test.ts`). O Playwright não foi aprovado (registro D-E8-01 no plano da FND).

### 5.1 Banco (pgTAP)

| Arquivo | O que o cabeçalho diz que cobre |
|---|---|
| `01_catalog.test.sql` | RLS em todo o `public`, `anon` sem acesso, privilégios por lista |
| `02_roles_matrix.test.sql` | Matriz de papéis da fundação: permitido e negado |
| `03_profiles.test.sql` | Perfil nasce sem papel; guardas de acesso; motivo opcional; sem autopromoção |
| `04_bootstrap.test.sql` | `bootstrap_first_admin` e `set_user_access` |
| `05_audit.test.sql` | Trilha append-only, motivo, origem |
| `06_proof_files_storage.test.sql` | `proof_files` e bucket privado |
| `07_cad_documents.test.sql` | Documento e normalização |
| `08_cad_partners_receivers.test.sql` | Sócio, apelido, recebedor, identificador, no nível da tabela |
| `09_cad_clients.test.sql` | Cliente, mensalidade, documento único, indicações, 1/n, bloqueio de exclusão, funções |
| `10_cad_roles_matrix.test.sql` | Matriz de papéis das tabelas novas |
| `11_cad_audit.test.sql` | Auditoria das tabelas novas |
| `12_cad_list_limits.test.sql` | Limites da RAT-D026 |

O pgTAP do legado (`docs/legado/07-10/supabase/tests/...`) não entra no `npm run db:test`.

### 5.2 Unitários (Vitest, sem Supabase)

Cobrem, pelos nomes e pelos módulos que importam: dinheiro e divisão igual; documento e máscara; formulários e esquemas de sócio, recebedor e cliente; limites e o espelho SQL desses limites; visão de lista; autorização de experiência; erros de cadastro; ambiente; cabeçalhos; redirect seguro; link de auth; senha; logger; comprovante (arquivo, corpo, acesso, serviço). Não cobrem competência, recebimento, saldo nem compensação, porque esses módulos não existem no código ativo.

### 5.3 Ponta a ponta (HTTP)

| Arquivo | Foco |
|---|---|
| `acesso.e2e.test.ts` | Login, guarda de rota, inativo, sem papel, convite, definir senha, recuperação, Mailpit local |
| `comprovantes.e2e.test.ts` | Upload, papéis, duplicidade, URL assinada |
| `cad-partners.e2e.test.ts` | Sócios por papel e pelos caminhos principais |
| `cad-receivers.e2e.test.ts` | Recebedores |
| `cad-clients.e2e.test.ts` | Clientes, documento, aviso de nome, 1/n, conflito de versão, inativar |
| `cad-clients-list.e2e.test.ts` | Lista e filtros |
| `cad-clients-concurrency.e2e.test.ts` | Concorrência de cliente |
| `cad-aliases.e2e.test.ts` | Lista de apelidos, só Administrador |
| `cad-limits.e2e.test.ts` | NUL, tipo de documento, tetos da RAT-D026 |
| `cad-ux.e2e.test.ts` | Textos e experiência por HTTP |

### 5.4 O que os testes não provam

- Telas no navegador, teclado e layout. Isso ficou com o responsável (28/11/2026 e de novo 16/12/2026).
- Deploy no Render, painel do Supabase, SMTP, backup.
- Qualquer regra de recebimento, competência, rateio persistido, apuração ou compensação.
- Que o banco hospedado tenha as migrations da CAD.

---

## 6. Verificação das telas feita pelo responsável

**Fato informado na tarefa deste estudo (16/12/2026).** O responsável testou as telas já aplicadas e confirmou que estão funcionais. Registro como verificação dele. Não é um defeito funcional reaberto.

**Fato de arquivo (28/11/2026).** Roteiro de 29 passos da CAD-001, em `npm run dev`, resultado "Teste realizado e aprovado" (`06-qa.md`, seção 15). A confirmação é global: não há anotação passo a passo no registro. O QA não reabriu o veredito.

Telas já aplicadas, pelo código, e portanto cobertas por essa orientação:

- login, recuperar senha, aceitar convite, definir senha, sair, estados de acesso;
- Dashboard vazio;
- clientes (lista, detalhe, novo, editar);
- sócios e recebedores;
- apelidos;
- placeholders "Em breve" dos módulos ainda não construídos (eles são a tela prevista da fundação, não um módulo pela metade).

**Fato.** QA-CAD-09 é um aviso de console só em desenvolvimento, nos formulários de login e de recuperar senha, depois de um envio recusado. O e-mail continua preenchido. Não aparece em `next start`. O QA o classificou como baixo, da fundação, fora do escopo da CAD. Não é defeito funcional das telas verificadas. Fica registrado para um fechamento de fundação, se o responsável pedir.

A ausência dos módulos operacionais não é falha dessas telas. É capacidade não iniciada (seção 3.3).

---

## 7. Riscos e dívidas

Severidade usada aqui: **alta** (dado real ou regra de negócio que o próximo plano não pode inventar), **média** (erro de continuidade se o próximo agente seguir documento atrasado ou handoff ignorado), **baixa** (residual conhecido, sem efeito no fluxo atual), **informativa**.

Nenhum registro de segurança ou de QA deixa achado crítico ou alto aberto sobre o código das telas já entregues. Os itens altos abaixo são condições para dado real ou para a próxima capacidade, não regressão das telas verificadas.

| ID | Sev. | Risco | Evidência |
|---|---|---|---|
| R1 | Alta, se entrar dado real | Plano gratuito do Render (dorme, sem garantia) e ausência de banco de homologação e de backup. A segurança trata isso como alto com dado real e baixo sem ele | `render.yaml` `plan: free`; P-05c2; SEG-E9B-07 |
| R2 | Alta, se entrar dado real | Dado pessoal (CPF de cliente, Pix, conta, comprovante) na auditoria sem redação e sem prazo; servidor da aplicação em Virginia e banco decidido em São Paulo | P-20; P-26; SEG-CAD-10; RAT-D022 e RAT-D018 |
| R3 | Alta para o próximo plano | Recebimento parcial, mais de uma mensalidade na mesma competência, estorno, vencimento por cliente e transições de competência não estão decididos. Implementar sem resposta inventa regra | P-09, P-10, P-11, P-12, P-21 em `11-Decisoes.md` e no plano da FND, seção 18 |
| R4 | Alta para gravar rateio | O momento do snapshot (confirmação do recebimento ou apuração) e a forma de registrar o centavo residual não estão decididos. A RAT-D006 já manda gravar o efetivo em cada recebimento; a M-01 ainda pergunta o momento | Plano CAD, R-C11 e seção 9.3; P-17 no plano da FND |
| R5 | Média | Identificador de recebedor inativo continua ativo. Se o reconhecimento casar só pelo identificador, um comprovante de conta inativa cai no sócio | SEG-CAD-08; comentário de `set_receiver_active` na migration `0300`. Handoff explícito do relatório da CAD, seção 4 |
| R6 | Média | Operador e Visualizador não leem recebedores. O lançamento manual, se for feito pelo Operador, não tem essa leitura. Abrir a leitura é decisão da próxima feature, não da matriz atual | Plano CAD, seção 6 |
| R7 | Média | Escrita futura que não passar por `assert_list_limit` contorna a RAT-D026 | Relatório CAD, R-D14; SEG-CAD-14 |
| R8 | Média | Documentos atrasados podem fazer o próximo agente desfazer o que já está na `main` ou publicar no lugar errado | `README.md` ainda diz que os módulos de negócio não existem e cita 237 testes de banco. O cabeçalho do plano da FND ainda fala a E9 na branch. O relatório da CAD, seção 3, ainda diz que a `main` não mudou e registra um fechamento "na Vercel" adiado (voltar textos do Render para a Vercel). A RAT-D022 continua sendo Render e não foi revogada. A P-05c2, no plano da FND, ainda recomenda "Vercel Pro" na coluna de proposta |
| R9 | Média | Não há registro, depois de 28/11/2026, de que as 4 migrations da CAD tenham sido aplicadas no banco hospedado. Publicar o código sem elas quebra os cadastros nesse ambiente | `07-relatorio.md`, itens 2 e 4. Git mostra a CAD na `main`; o schema remoto não está no git |
| R10 | Média | CI e o workflow de migrations dependiam, na revisão 11, da cobrança do GitHub. Aplicação remota fica manual. Este estudo não viu se isso mudou | Plano FND revisão 11; `README.md` |
| R11 | Baixa | Teto de comprovante de 4 MiB marcado como provisório; retenção e antivírus em aberto. Comprovante `PENDING_UPLOAD` com o mesmo hash bloqueia os demais, sem expiração (QA da FND, achado baixo) | P-15; migration `0400`; `06-qa.md` da FND |
| R12 | Baixa | Redação de log não cobre todo CNPJ mascarado, Pix de telefone ou conta. Hoje o risco é baixo; a importação que logar esses valores precisa rever | SEG-CAD-13 |
| R13 | Baixa | "Registro não encontrado" pode responder HTTP 200 por streaming do Next. Não vaza dado | SEG-CAD-07 |
| R14 | Informativa | Aviso de console em desenvolvimento no login e na recuperação | QA-CAD-09. Fora de defeito funcional (seção 6) |
| R15 | Informativa | Repositório público, com RLS, seeds fictícios e fraquezas aceitas pela RAT-D020 (limite de login por IP do servidor; sessão). Segredo real não foi o achado da varredura de 25/11/2026 | SEG-E9B-05 e SEG-E9B-06 |

Dívida estrutural, sem severidade de incidente: `splitEqually` não está ligada a tabela; o Dashboard não calcula; não há tela de auditoria; não há importação de planilha; o legado permanece no repositório por decisão (RAT-D012), inclusive com senha antiga só de ambiente local, já encerrada como SEG-E45-09.

---

## 8. Fronteira seguinte

**Fato.** Não existe pasta de feature depois de FND-001 e CAD-001. Não há plano aprovado do próximo módulo. Este estudo não batiza feature nova.

**Fato.** O shell já reserva, nesta ordem (`NAV_ITEMS`): Competências, Recebimentos, Importar comprovantes, Pendências de reconhecimento, Apuração, Compensações. Todos com `available: false`. Usuários e Parâmetros também.

**Fato.** O Brain ativo exige, para o sistema responder o que a visão geral pede (`01-Visao-Geral.md`), recebimento dentro de competência (RN-002, RAT-D003) e lançamento manual com cálculo dos direitos (RN-006, Fluxo 3, motor `07`, RAT-D006). O roadmap que coloca isso na fase 1 é rascunho (`12-Roadmap.md`). Ele coincide com essa leitura; não a decide.

**Inferência, sustentada por essa evidência.** A fronteira seguinte é o ciclo operacional que o shell reserva e o Brain ativo descreve, começando por competência e recebimento manual, porque a alocação da RAT-D006 não tem onde morar sem recebimento, e a importação/OCR (RAT-D008, P-16) depende de recebimento e de reconhecimento. Importação de planilha e tela de usuários não são o próximo passo que os documentos apontam: a planilha foi deixada de fora da CAD de propósito, e usuários continuam na P-24.

### 8.1 Dependências que a evidência sustenta

Antes de fechar o desenho de competências e recebimentos (o próprio plano da FND diz "decidir antes"):

- P-09 — recebimento parcial;
- P-10 — mais de uma mensalidade do mesmo cliente na mesma competência;
- P-11 — estorno (se existir, o plano recomenda lançamento compensatório, e isso ainda é proposta);
- P-12 — data de vencimento por cliente na competência;
- P-21 — quem move "em conferência" e a reabertura, e quais pré-condições existem além do texto do `09`.

Antes de persistir o rateio que o Fluxo 3, passo 7, acopla ao lançamento:

- M-01 — momento do snapshot: confirmação do recebimento ou apuração (plano da CAD, seção 9.3). A RAT-D006 já exige gravar o efetivo por recebimento; a M-01 é o que ainda falta para não escolher o momento no escuro;
- P-17 — como registrar o resíduo de arredondamento. A primitiva já reparte por maior resto; a persistência não está decidida.

Antes de definir o intervalo da competência:

- P-19 — fuso. A recomendação no plano é `America/Sao_Paulo`. Continua proposta.

Antes de gerar compensações (não é pré-requisito de um lançamento que ainda não as gera, e o Fluxo 3 não chega a listar compensações; a etapa 5 do motor sim):

- P-22 — critério para reduzir movimentos e o que é liquidação parcial de uma compensação.

Handoffs já escritos, para não serem redescobertos:

- Reconhecimento futuro só com recebedor ativo e sócio ativo (SEG-CAD-08). Inativar recebedor não inativa Pix nem conta.
- Qualquer escrita nova de cadastro passa pela conferência de limite do banco (R-D14).
- Matriz atual: Operador não lê recebedor. Recebimentos precisa de decisão se isso muda (plano CAD, seção 6).
- Troca de sócios não reescreve o que já foi recebido (RAT-D025, RAT-D006).
- Cliente ativo continua exigindo sócio. Mensalidade padrão já está no cliente; isso não cria recebimento.
- Papel Sócio continua sem dado até a P-02b. Dá para desenhar o ciclo interno sem resolver a P-02b, desde que o plano mantenha a negação.
- Peças reutilizáveis: `splitEqually`, `apportion`, `parseMoney`, `to_money`, auditoria, papéis, API de arquivo. Nenhuma delas substitui tabela de recebimento.

Não bloqueiam o desenho local com dados fictícios, e bloqueiam dado real ou operação hospedada confortável:

- P-05c2, P-20, P-26 — dado real;
- P-25 — SMTP e domínio dos e-mails de convite e recuperação;
- P-24 — usuários pela aplicação ou pelo painel;
- P-16 — provedor de OCR, quando a fronteira chegar na importação;
- P-15 — tamanho definitivo, retenção e antivírus de comprovante;
- P-02b — o que o sócio vê;
- U-C11 — troca de sócio em lote. Não bloqueia recebimento.

**Proposta deste estudo, não é decisão:** não abrir a próxima feature nomeando-a aqui. O agente de continuidade deve levar as pendências da seção 9 ao responsável antes de transformar o ciclo operacional em plano aprovado. Enquanto P-09, P-10, P-11, P-12 e P-21 estiverem abertas, um plano de competências e recebimentos estaria inventando regra.

---

## 9. Listas

### 9.1 DECISÃO OFICIAL

Vigentes e cumpridas no que já existe, ou ainda sem módulo onde se aplicar (detalhe na seção 4):

RAT-D001, RAT-D002, RAT-D003, RAT-D005 (já revisada), RAT-D006, RAT-D007, RAT-D008, RAT-D009, RAT-D010, RAT-D011, RAT-D012, RAT-D013, RAT-D014, RAT-D015, RAT-D017, RAT-D018, RAT-D019, RAT-D020, RAT-D021, RAT-D022, RAT-D023, RAT-D024, RAT-D025, RAT-D026.

Revogada: RAT-D004 (percentual padrão por sócio).

Revisadas: RAT-D005 (acabou a normalização proporcional; o cliente continua escolhendo os sócios); RAT-D016 (a hospedagem deixou de ser Vercel; a stack e o Supabase continuam). Quem vale para hospedagem é a RAT-D022.

Regras de negócio ativas que o código de cadastro já reflete, com a revisão de 22/10/2026: RN-001, RN-004 no trecho "o cliente escolhe os sócios", RN-015 para as entidades que existem. RN-003 e RN-005 estão revistas ou revogadas pela RAT-D015; o parágrafo antigo ainda está no arquivo, debaixo da nota.

Encerradas por RAT, para não voltarem como pendência:

- P-01 empresa única → RAT-D010
- P-02 papéis e login de sócio → RAT-D011 (a P-02b continua)
- P-03 código antigo → RAT-D012
- P-04 nome → RAT-D013
- P-04b vocabulário → RAT-D017
- P-05 repositório → RAT-D014
- P-05b hospedagem original → RAT-D016, depois RAT-D022
- P-05c1 região do banco → RAT-D018
- P-06, P-06a, P-06b divisão → RAT-D015
- P-06c soma de percentuais → sem objeto, porque não há percentual preenchido
- P-07 percentual por cliente → encerrada pela P-06a
- P-08 recebedor intermediário → RAT-D023 (sempre um sócio)
- P-13 CNPJ alfanumérico → RAT-D024
- QA-CAD-02 rótulo do cliente → complemento da RAT-D017 ("CPF" / "CNPJ")
- QA-CAD-07 limites → RAT-D026
- QA-CAD-08 busca de documento → prefixo, resposta de 27/11/2026 (R-C17 no plano; não é uma RAT nova)

### 9.2 PROPOSTA

Não decidir por estas linhas. Estão no repositório como recomendação, rascunho ou leitura de orquestrador:

- Roadmap em fases (`12-Roadmap.md`, rascunho).
- Modelo físico antigo em `06-Dados.md` (`parts`, percentuais). A nota e a RAT-D015 prevalecem.
- Perfis do `10-Seguranca-e-Auditoria.md` no trecho "altera percentuais". A nota do arquivo e a RAT-D015 prevalecem. O rascunho também cita controle por organização; a RAT-D010 não tem multiempresa.
- Score e ordem de identificação em `08` (rascunho), alinhados à RAT-D008 só na ideia de sugestão.
- P-14 MFA (TOTP) no plano da FND. A RAT-D020, posterior, deixa camadas extras fora até nova decisão. Prevalece a RAT-D020.
- P-05c2 no plano da FND ainda cita "Vercel Pro" na recomendação. A hospedagem oficial é Render (RAT-D022). O que está pendente é homologação separada e planos pagos, não a volta à Vercel.
- P-11, se um dia for aceita: "lançamento compensatório" é a recomendação do plano, não a decisão.
- P-17 "campo de ajuste na alocação", P-18 "retenção de auditoria de pelo menos 5 anos" e "leitura só do administrador", P-19 fuso `America/Sao_Paulo`. A leitura só do administrador já está implementada na fundação; retenção e hash da trilha não.
- P-22 critério de minimização das compensações.
- M-01 não escolhe o momento; só registra a pergunta.
- Item 3 do relatório da CAD (28/11/2026): fechamento da fundação "na Vercel", adiado, que pediria reverter textos do Render. Não há RAT revogando a RAT-D022. Tratar aquele item como histórico de processo, não como ordem de mudar a hospedagem.
- U-C11 ferramenta em lote para tirar sócio de vários clientes.
- Convenção SEG-CAD-15 de dados de teste: decisão técnica do orquestrador, não é RAT.

### 9.3 DECISÃO PENDENTE

Lista oficial em `11-Decisoes.md` (seção "Decisões pendentes"):

| ID | Pergunta | Efeito na continuidade |
|---|---|---|
| P-02b | O que o sócio com login pode ver e fazer | Bloqueia visão do sócio. Não bloqueia o ciclo interno se a negação atual for mantida |
| P-05c2 | Banco de homologação separado e planos pagos, antes de dado real | Bloqueia dado real. Não bloqueia desenho com dado fictício |
| P-24 | Usuários pela aplicação (exige chave secreta no servidor) ou pelo painel | Bloqueia a tela de usuários. Não bloqueia recebimento |
| P-25 | SMTP e domínio dos e-mails de convite e recuperação | Bloqueia convite/recuperação folgados no ambiente hospedado. O local usa Mailpit |
| P-26 | LGPD e transferência internacional (app em Virginia, banco em São Paulo) | Bloqueia dado real |
| P-09 | Recebimento parcial | **Bloqueia** fechar Recebimentos |
| P-10 | Mais de uma mensalidade do mesmo cliente na mesma competência | **Bloqueia** fechar Competências e Recebimentos |
| P-11 | Estorno | **Bloqueia** fechar correção de recebimento |
| P-12 | Vencimento por cliente na competência | **Bloqueia** fechar Competências |

Pendências que estão no plano da FND (seção 18) ou no plano da CAD e **não** foram promovidas a RAT nem riscadas no Brain. Continuam pendentes:

| ID | Onde está registrada | Efeito |
|---|---|---|
| P-15 | Plano FND | Tamanho definitivo, retenção e antivírus do comprovante. O código usa 4 MiB provisório. Bloqueia política de produção do arquivo, não a API já entregue |
| P-16 | Plano FND | Provedor de OCR e processamento assíncrono. Bloqueia importação inteligente, não o lançamento manual |
| P-17 | Plano FND | Como persistir o resíduo de centavo. **Bloqueia** a tabela de alocação |
| P-18 | Plano FND | Retenção da auditoria e encadeamento por hash. Leitura pelo administrador já existe. Bloqueia governança de longo prazo e entra na conversa de dado real junto com a P-20 |
| P-19 | Plano FND | Fuso da competência. **Bloqueia** definir o período |
| P-20 | Plano FND; reforçada na CAD (SEG-CAD-10) | Base legal e retenção de CPF, dado bancário, comprovante e auditoria sem redação. Bloqueia dado real |
| P-21 | Plano FND | Transições de competência além do texto do `09`. **Bloqueia** fechar Competências |
| P-22 | Plano FND | Minimização das compensações e liquidação parcial. **Bloqueia** Apuração/Compensações |
| M-01 | Plano e modelagem da CAD | Momento do snapshot do rateio. **Bloqueia** persistir alocação sem inventar o momento |
| U-C11 | Relatório da CAD | Troca de sócio em lote. Não bloqueia o ciclo |
| Histórico git | SEG-CAD-15 e relatório da CAD | Aceitar ou não os valores de exemplo antigos já publicados. A segurança não recomenda reescrever. Não bloqueia o ciclo |

P-14 não entra como trabalho pendente: a RAT-D020 prevalece sobre a recomendação de MFA do plano.

---

## 10. Arquivos-chave para o agente `plano-continuidade`

Ler nesta ordem, sem reabrir as telas como defeito:

1. Este arquivo.
2. `brain-mensalidades-rateio/11-Decisoes.md` — RAT vigentes e a lista oficial de pendências. Conferir se alguma pendência da seção 9.3 foi respondida depois deste estudo.
3. `brain-mensalidades-rateio/03-Regras-de-Negocio.md`, `04-Fluxos.md`, `07-Motor-de-Rateio.md`, `09-Competencias-e-Liquidacao.md` — o que o próximo ciclo teria de cumprir. Ignorar parágrafos que a própria nota marca como revogados.
4. `brain-mensalidades-rateio/01-Visao-Geral.md` e `05-Modulos.md` — saídas e módulos. `06`, `08`, `10` e `12` são rascunho.
5. `src/lib/navigation.ts` — fronteira já reservada no menu (`available: false`).
6. `src/domain/shared/equal-split.ts`, `src/domain/shared/apportion.ts`, `src/domain/shared/money.ts` — o que já pode ser reutilizado no rateio, e o que ainda não está ligado a tabela.
7. `src/domain/cadastros/limits.ts` e `supabase/migrations/20261125000200_cad_tables.sql` — invariantes de cadastro que recebimento e importação não podem contornar (sócio ativo, cliente ativo com sócio, limites, recebedor imutável de sócio).
8. `docs/features/CAD-001-socios-e-clientes/07-relatorio.md` seção 4 e `05-seguranca.md` (SEG-CAD-08, SEG-CAD-10, SEG-CAD-13) — handoffs. A seção 3 do relatório está atrasada em relação à `main` (merge e "voltar para a Vercel"); prevalece a RAT-D022 e o git.
9. `docs/features/CAD-001-socios-e-clientes/01-plano.md` seções 3.2, 6 e 9 — fora de escopo, matriz de papéis, M-01.
10. `docs/features/FND-001-fundacao/01-plano.md` seção 18 — pendências P-15 a P-22, com a ressalva de que a coluna "recomendação" é proposta.
11. `supabase/migrations/20261023000200_audit.sql` e `20261023000400_proof_files.sql` — auditoria e comprovante já prontos para a próxima feature estender, não recriar.
12. `docs/legado/07-10/README.md` — o que não copiar (Indicador, percentual, papéis antigos).
13. `README.md` e `render.yaml` — operação. Tratar o parágrafo de estado do README (módulos de negócio inexistentes; 237 testes de banco) como desatualizado.

Não editar, neste passo de continuidade, o Brain, os planos aprovados nem os relatórios de feature, salvo pedido explícito do responsável. Não ler `.acessos/`. Não gravar segredo, URL real de serviço, ref de projeto Supabase nem e-mail real. Seeds e exemplos só com nomes fictícios.
