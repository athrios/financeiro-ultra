# Fluxo de telas — competência, recebimento e divisão gravada

| Campo | Valor |
|---|---|
| Etapa | Plano de execução, passo 2 |
| Agente | `design-ui-ux` |
| Data | 16/12/2026 |
| Entrada | `03-plano-execucao.md` (seções 5, 6 e 8); `04-modelagem-dados.md` (seções 2 e 6); telas de `src/app/(app)/clientes/` e `src/app/(app)/configuracoes/socios/`; shell em `src/components/shell/` e `src/components/ui/` |
| Status | Desenho para implementação. Não altera regra de negócio, o Brain, o plano nem a modelagem. Não há código de produção neste arquivo |

## Como ler

- **Resposta do responsável** e **RAT** já mandam. A tela não as reabre.
- **PROPOSTA** é decisão de tela: rótulo, bloco, rota de página e diálogo. O desenvolvedor implementa dentro dela. Não vira RAT.
- **DECISÃO PENDENTE** fica marcada. A tela não escolhe o desfecho e não preenche o vazio com uma frase.

Nomes de exemplo são fictícios (RAT-D019): Cliente Modelo, Sócio Alfa, Sócio Beta, Sócio Gama. Textos entre aspas são o texto da interface. `{mês}` e `{valor}` são preenchidos pelo sistema.

A tela não calcula dinheiro. Mostra o que o servidor devolve. Não envia parcela, não grava prévia e não trata o valor desenhado no navegador como divisão.

O visual é o que já existe: `PageHeader`, `Card`, `Table`, `Badge`, `Alert`, `EmptyState`, `ErrorPanel`, `ContentSkeleton`, `FlashAlert`, `Breadcrumbs`, `ConfirmActionDialog`, `ReasonField`, `MoneyField`, `StatusBadge`, `ForbiddenState` e `PartnerNoScopeState`. Não há família nova de componente nem tom novo de cor.

---

## 1. Jornada

Papéis desta fronteira: Administrador e Operador lançam e marcam Estornado; só o Administrador grava a divisão e o dia de vencimento; Visualizador consulta; Sócio permanece na tela de sem escopo.

### J1 — Ver os meses já abertos

1. Administrador, Operador ou Visualizador abre **Competências**.
2. Vê os meses civis de Brasília, do mês corrente até o mesmo mês dois anos à frente, inclusive. Em dezembro de 2026, de dezembro de 2026 a dezembro de 2028.
3. Não há botão de abrir mês. O mês que ainda aceita lançamento aparece como **Aberta**. O mês em que a divisão já foi gravada aparece como **Divisão gravada**, com o instante em horário de Brasília.

### J2 — Lançar um recebimento

1. Administrador ou Operador, num mês **Aberta**, aciona **Lançar recebimento**.
2. Informa competência, cliente ativo, valor, data civil dentro daquele mês e recebedor ativo de sócio ativo.
3. Vê a **Prévia**: a divisão igual do valor entre os sócios indicados naquele instante, em reais.
4. Confirma uma vez. O recebimento fica **Confirmado**. A prévia não é gravada.
5. Outro recebimento do mesmo cliente, no mesmo mês, é outro envio. A tela não junta os dois nem impede o segundo.

### J3 — Consultar antes da divisão gravada

1. Quem pode ler abre o recebimento **Confirmado** que ainda não entrou na divisão.
2. A divisão mostrada se chama **Prévia**. O servidor a recalcula na hora. Não é a divisão gravada.
3. O Visualizador vê essa prévia na consulta. Não vê o formulário de lançamento.

### J4 — Marcar Estornado antes da divisão gravada

1. Administrador ou Operador, no recebimento **Confirmado** ainda sem divisão gravada, aciona **Marcar como estornado**.
2. O diálogo diz que o recebimento continua na lista, que não surge outra linha e que não surge valor negativo.
3. Depois da confirmação, a linha permanece, com a marca **Estornado**. A prévia some: esse recebimento não entra na divisão.

### J5 — Gravar a divisão

1. Só o Administrador, na competência **Aberta**, aciona **Gravar a divisão**.
2. O diálogo lista o que será gravado: cada recebimento confirmado que ainda não está estornado, e a parcela de cada sócio indicado ativo naquele instante.
3. Confirma. A competência passa a **Divisão gravada** e deixa de aceitar lançamento e um segundo ato.
4. Nos recebimentos que entraram, a divisão deixa de se chamar prévia e passa a se chamar **Divisão gravada**.
5. Operador e Visualizador não veem o botão.

### J6 — Marcar Estornado depois da divisão gravada

1. Administrador ou Operador abre um recebimento que já tem divisão gravada.
2. Antes de confirmar a marca, a tela mostra quem deve quanto à conta daquele recebimento.
3. Confirma. A divisão gravada permanece com os mesmos valores. A marca **Estornado** entra na mesma linha. O reembolso registrado aparece para quem pode ver a conta. Não há botão de pagar.

### J7 — Dia de vencimento

1. O Administrador, no formulário de cliente que já existe, informa um dia de 1 a 31, ou deixa em branco.
2. Na competência, se o dia cabe no mês, aparece a data civil, sem hora.
3. Se o dia não cabe, a competência mostra o dia cadastrado e deixa a data vazia, sem frase no lugar.
4. Operador e Visualizador veem o dia no detalhe do cliente e a data na competência. Não gravam.

### J8 — Operador consulta o cadastro

1. O Operador abre Sócios, o recebedor, Pix, conta e Apelidos como o Administrador.
2. Vê ativos e inativos. Não vê **Novo**, **Editar**, **Salvar**, **Inativar** nem **Reativar**.
3. O Visualizador continua nos clientes como hoje e não entra nessas telas.

### J9 — Competência que já não aceita lançamento

1. Administrador ou Operador abre um mês **Divisão gravada** e tenta lançar.
2. O formulário não abre. A página diz que a competência já não aceita lançamento e volta ao mês.
3. O recebimento que já existe continua consultável. A marca Estornado continua disponível para Administrador e Operador.

---

## 2. Estrutura das telas

### 2.1 Mapa

Rotas dentro do shell atual. A autorização de verdade é o banco. A tabela é a experiência.

| Tela | Rota (PROPOSTA) | Quem abre | O que é |
|---|---|---|---|
| Lista de competências | `/competencias` | Administrador, Operador, Visualizador | Horizonte já aberto |
| Competência | `/competencias/[id]` | Os três | Mês, vencimentos, recebimentos, ato |
| Lista de recebimentos | `/recebimentos` | Os três | Consulta no horizonte, com filtro de mês |
| Novo recebimento | `/recebimentos/novo` | Administrador, Operador | Formulário. Os outros papéis: **Sem permissão** |
| Recebimento | `/recebimentos/[id]` | Os três | Prévia ou divisão gravada, e a marca |

**PROPOSTA.** O lançamento feito a partir do mês abre `/recebimentos/novo?competencia={id}` com esse mês já escolhido. O item de menu ativo segue a regra que já existe: caminho sob `/competencias` marca Competências; caminho sob `/recebimentos` marca Recebimentos.

Trilha, no componente que já existe: Competências > {mês}; Recebimentos > {cliente}; Competências > {mês} no recebimento, como link de volta ao mês.

### 2.2 Menu

**Resposta do responsável.** Competências e Recebimentos saem do placeholder para Administrador, Operador e Visualizador. O texto de apoio de Competências deixa de prometer conferência, liquidação e reabertura. `/apuracao` continua **Em breve**.

**PROPOSTA de texto**, no lugar da descrição atual de Competências:

> Meses já abertos, lançamento de recebimentos e a divisão gravada.

A descrição de Recebimentos permanece: "Registro e consulta dos recebimentos dos clientes."

| Item | Experiência |
|---|---|
| Competências, Recebimentos | Continuam no menu dos três papéis de leitura. Deixam de ser placeholder |
| Sócios, Apelidos | Passam a aparecer também para o Operador. Continua oculto para o Visualizador |
| Clientes | Igual |
| Dashboard, Importar comprovantes, Pendências, Apuração, Compensações, Usuários, Parâmetros | Iguais, inclusive placeholder e papéis do menu |

O papel Sócio continua sem menu e na tela **Acesso de sócio ainda não disponível**.

### 2.3 O que cada papel vê

"Oculto" = o controle não é desenhado. "Sem permissão" = a rota de gravar, aberta pelo endereço, usa o estado que já existe.

| | Administrador | Operador | Visualizador | Sócio |
|---|---|---|---|---|
| Lista e detalhe de competência, recebimento e divisão gravada | Sim | Sim | Sim | Sem escopo |
| Prévia, na consulta | Sim | Sim | Sim | — |
| Formulário de lançamento e escolha do recebedor | Sim | Sim | Sem permissão | — |
| Marcar Estornado | Sim | Sim | Oculto | — |
| Botão **Gravar a divisão** | Sim, no mês aberto | Oculto | Oculto | — |
| Recebedor, Pix, conta, apelido | Sim | Sim, sem gravar | Não | — |
| Dia de vencimento, gravar | Sim, no formulário de cliente | Não | Não | — |
| Dia de vencimento, ler no cliente e a data na competência | Sim | Sim | Sim | — |
| Clientes, como hoje | Sim | Sim, leitura | Sim, leitura | — |
| Auditoria em tela | Não há página | Não há página | Não | — |

**Resposta do responsável.** O Operador lê cadastro, recebedor, Pix, conta, apelido e auditoria como o Administrador, e não grava essas tabelas. O Visualizador não ganha essa leitura. Não há tela nova de auditoria: os dois papéis que leem a trilha continuam sem uma página de auditoria. Esta fronteira não desenha essa página.

**PROPOSTA.** No detalhe do cliente, o nome do sócio vira link também para o Operador, porque ele passa a abrir o sócio. Para o Visualizador o nome continua texto, como hoje. Apelidos inativos do cliente passam a aparecer para o Operador, no mesmo bloco recolhido que o Administrador já tem. O Visualizador continua só com os ativos.

### 2.4 Lista de competências (`/competencias`)

**Resposta do responsável.** Ninguém abre competência. O horizonte é o mês civil corrente em `America/Sao_Paulo` até o mesmo mês dois anos à frente, inclusive. O mês corrente é o do servidor nesse fuso, não o relógio do navegador nem o dia UTC.

**PROPOSTA de estrutura**, de cima para baixo:

1. `PageHeader`. Título **Competências**. Descrição: o texto da seção 2.2. Sem ação de abrir mês.
2. Tabela, na ordem do mês corrente para a frente. Sem paginação: o horizonte cabe numa página. Sem busca.
3. Sem rodapé de totais e sem cartão de número.

| Coluna | Conteúdo |
|---|---|
| **Mês** | Nome do mês e o ano, como link para a competência. Exemplo: "Dezembro de 2026". No mês corrente, ao lado, selo com ícone e o texto **Mês corrente** |
| **Situação** | **Aberta** ou **Divisão gravada**, selo com ícone e texto |
| **Recebimentos** | Quantidade de recebimentos daquele mês, inclusive os estornados. Número auxiliar, não é Recebido, Devido nem Saldo |

A linha inteira não é clicável. O mês é o link. Não há coluna de ações.

Caption oculto: "Competências do mês corrente até o mesmo mês dois anos à frente, em horário de Brasília."

**PROPOSTA.** A lista não anuncia criação automática de mês. Se o servidor completou o horizonte ao abrir a página, a pessoa só vê os meses. Não há toast "competências abertas".

### 2.5 Competência (`/competencias/[id]`)

**PROPOSTA de estrutura:**

1. Trilha: Competências > {mês}.
2. `PageHeader`. Título: "{Mês} de {ano}". No `meta`, o selo **Aberta** ou **Divisão gravada**.
3. Uma linha de situação, em texto:
   - Aberta: "Aceita lançamento."
   - Divisão gravada: "Divisão gravada em {dd/mm/aaaa às hh:mm}. Não aceita lançamento novo." O instante usa o formatador que já existe, em `America/Sao_Paulo`.
4. Ações do cabeçalho, no máximo uma primária:
   - **Lançar recebimento**, primário, para Administrador e Operador, só no mês aberto.
   - **Gravar a divisão**, `outline`, só para o Administrador, só no mês aberto.
5. Bloco **Vencimento**.
6. Bloco **Recebimentos deste mês**, a mesma linha da seção 2.6, já filtrada por este mês, sem o filtro de mês.

Não há link para Apuração, Compensações nem Liquidar. O instante gravado não vira botão.

#### Vencimento

**Resposta do responsável.** O dia fica no cliente e só o Administrador grava. Na competência, a data é esse dia no mês civil, sem hora. Sem dia informado, a competência não mostra data. A tela não mostra atraso, não bloqueia lançamento e não muda o estado por causa da data.

**PROPOSTA.** Tabela só dos clientes que têm dia gravado. Cliente sem dia não entra neste bloco: a competência não mostra data para ele. Ordem alfabética do nome. Situação do cliente com o `StatusBadge` que já existe, porque o dia não depende de o cliente estar ativo.

| Coluna | Quando o dia cabe no mês | Quando o dia não cabe |
|---|---|---|
| **Cliente** | Nome, link para o cliente | Igual |
| **Dia** | O inteiro gravado, de 1 a 31 | O mesmo inteiro. Exemplo: 31 em fevereiro continua **31** |
| **Data** | A data civil, `dd/mm/aaaa`, sem hora | Célula vazia. Sem palavra, sem "último dia", sem "em atraso" |

**DECISÃO PENDENTE.** O que a data passar significa, e o que fazer com o dia 29, 30 ou 31 num mês curto, não foi decidido. A célula de data fica vazia de propósito. Não inventar frase para o vazio, nem para leitor de tela. O cabeçalho **Data** e o **Dia** ao lado são o que a linha comunica.

Bloco vazio, quando nenhum cliente tem dia: título "Nenhum dia de vencimento cadastrado." Sem ação de cadastrar em lote. O Administrador cadastra no cliente.

#### Ato, antes de confirmar

**Resposta do responsável.** Só o Administrador grava a divisão, no mês ainda aberto. O conjunto é o dos recebimentos daquele mês, confirmados, não estornados, ainda sem divisão gravada. A divisão é 1/n entre os sócios com indicação ativa na hora do ato. Depois de gravada, não se reescreve. Conjunto vazio ainda grava o instante.

**PROPOSTA.** O diálogo é o `ConfirmActionDialog` que já existe. Título: "Gravar a divisão de {mês}?". Descrição: "Confira o que será gravado. O servidor recalcula ao confirmar. A tela não envia estes valores."

Corpo, nesta ordem:

1. Recebimentos que entram. Para cada um: cliente, valor, data, e a lista sócio + parcela em reais. O título deste trecho é **O que será gravado**. Não se chama prévia.
2. Recebimentos estornados do mês, se houver, sob o título **Não entram**, só cliente e valor, sem parcela.
3. Se não houver recebimento que entre: "Nenhum recebimento confirmado entra nesta divisão. Confirmar grava o instante, e a competência deixa de aceitar lançamento e um segundo ato."
4. Consequência, em texto fixo: "Depois de gravar, a divisão não pode ser reescrita e esta competência não aceita outro lançamento nem um segundo ato. A marca Estornado continua disponível."
5. `ReasonField`, motivo opcional.

Botão de confirmação: **Gravar a divisão**. Foco inicial em **Cancelar**. O botão não é vermelho: a ação não apaga o recebimento.

Se o servidor recusar porque algum cliente do conjunto está sem indicação ativa, o diálogo continua aberto, nada aparece como gravado, e o aviso é: "Não foi possível gravar a divisão. Há recebimento de cliente sem sócio indicado ativo. Nada foi gravado."

### 2.6 Recebimentos

A lista do mês e a lista `/recebimentos` usam a mesma linha. Em `/recebimentos`, a página tem:

1. `PageHeader` **Recebimentos**, com **Lançar recebimento** para Administrador e Operador.
2. Filtro na URL, no padrão da lista de clientes: **Mês** (os meses do horizonte; padrão, o mês corrente) e **Situação** (Todos, Confirmados, Estornados).
3. A tabela.

| Coluna | Administrador e Operador | Visualizador |
|---|---|---|
| **Cliente** | Nome, link para o cliente | Igual |
| **Valor** | Reais, à direita, `tabular-nums`, peso regular. Link para o recebimento, com nome acessível "Abrir recebimento de {cliente}, {valor}" | Igual |
| **Data** | Data civil do pagamento, sem hora | Igual |
| **Recebedor** | Nome do titular e o sócio, link para o recebedor | Coluna ausente |
| **Situação** | **Confirmado** ou **Estornado** | Igual |
| **Divisão** | **Prévia**, **Divisão gravada** ou **Não entra na divisão** | Igual |

**PROPOSTA.** Dois recebimentos do mesmo cliente são duas linhas. Não há agrupamento que esconda o segundo. O valor estornado continua positivo: não há sinal de menos e não há risco no número. A marca é o selo, não a cor da linha. A linha não fica apagada nem riscada.

**Não entra na divisão** é o recebimento estornado que não tem parcela gravada. É a regra já decidida, dita na célula, no lugar de uma prévia.

Não usar as palavras Recebido, Devido e Saldo nestas telas. O valor do recebimento se chama **Valor**. A parcela se chama pelo nome do sócio e pelo valor, dentro de **Prévia** ou **Divisão gravada**.

### 2.7 Lançar recebimento (`/recebimentos/novo`)

**Resposta do responsável.** Administrador e Operador confirmam competência, cliente, valor, data civil e recebedor. O valor pode ser menor que a mensalidade e é maior que zero. A data cai no mês civil da competência. O seletor oferece cliente ativo e recebedor ativo de sócio ativo. O recebedor não precisa ser um sócio indicado no cliente. A prévia aparece antes de gravar, é recalculada no servidor e não é gravada.

**PROPOSTA de estrutura**, formulário numa coluna `max-w-2xl`, um **Confirmar recebimento**:

1. **Competência.** Lista só dos meses **Aberta** do horizonte. Vindo do mês, aquele mês já vem escolhido e pode ser trocado por outro mês aberto. Mês com divisão gravada não entra na lista.
2. **Cliente.** Clientes ativos, ordem alfabética, no mesmo tipo de seleção da lista de clientes. Ajuda: "Somente clientes ativos."
3. Ao escolher o cliente, uma linha só de leitura: **Mensalidade padrão** com o valor do cadastro, e **Dia de vencimento** com o inteiro ou "Não informado". Não compara o valor lançado com a mensalidade e não compara a data do pagamento com o vencimento. Se o dia não cabe naquele mês, mostra o inteiro e não mostra data, sem frase.
4. **Valor (R$).** O mesmo campo de dinheiro do cliente: rótulo visível, prefixo R$, texto decimal, "Valor lido" ao sair do campo. Ajuda: "Pode ser diferente da mensalidade padrão. Outro recebimento do mesmo cliente é outro lançamento." Sem teto e sem aviso de "abaixo" ou "acima".
5. **Data do pagamento.** Dia civil, sem hora. Ajuda: "Dia do mês de {mês}. Sem hora." Data fora desse mês: "A data precisa cair em {mês de ano}." A data é mostrada como dia de calendário. Não passa pelo formatador de instante, para o fuso não mudar o dia.
6. **Recebedor.** Opções no texto "{titular} · {sócio}", só recebedor ativo de sócio ativo. Ajuda: "A conta que recebeu. Não precisa ser um sócio indicado no cliente." Pix e número de conta não entram na opção: continuam na ficha do recebedor, que Administrador e Operador abrem se precisarem distinguir. Se o mesmo sócio tiver dois recebedores com o mesmo titular, a opção acrescenta a descrição de Pix ou de conta que a ficha já mostra, só o bastante para distinguir.
7. Bloco **Prévia**, abaixo dos campos, quando cliente e valor são válidos. Ver 2.8.
8. O motivo não fica solto no formulário. Entra no diálogo, opcional.

Endereço com mês que já tem divisão gravada: a página não mostra o formulário. Mostra o estado da seção 4, **já não aceita lançamento**.

### 2.8 Recebimento (`/recebimentos/[id]`)

**PROPOSTA de estrutura:**

1. Trilha: Recebimentos > {cliente}. Link secundário para o mês.
2. `PageHeader` com o nome do cliente. No `meta`, o selo **Confirmado** ou **Estornado**. Ação **Marcar como estornado** para Administrador e Operador, só enquanto está confirmado. Oculta para o Visualizador e para recebimento já estornado.
3. Cartão **Dados**: competência (link), cliente (link), valor, data civil. Recebedor (link) só para Administrador e Operador. O Visualizador não tem a linha Recebedor, nem Pix, nem conta.
4. Um único bloco de divisão, com um título só:

| Momento | Título do bloco | De onde vêm os números |
|---|---|---|
| Confirmado, ainda sem parcela | **Prévia** | Servidor, na hora, com as indicações ativas da consulta |
| Depois do ato, tenha ou não a marca Estornado | **Divisão gravada** | As parcelas gravadas. A tela não recalcula por cima |
| Estornado sem parcela | Sem bloco de divisão | A coluna da lista já diz **Não entra na divisão** |

#### Prévia

**PROPOSTA.** Cartão com `h2` **Prévia** e um `Alert` `info` permanente:

> Isto não é a divisão gravada. O servidor recalcula ao confirmar e não grava estas parcelas. Se os sócios do cliente mudarem antes de gravar a divisão, os valores gravados podem ser outros.

Lista: nome do sócio e valor em reais, à direita. Inclui parcela R$ 0,00 quando o servidor devolver zero. Sem coluna de percentual, sem "≈ %", sem coluna de ajuste. Abaixo, "Soma: {valor do recebimento}". Se as parcelas não forem todas iguais, uma nota: "A diferença entre as parcelas é de no máximo 1 centavo." A nota não marca um sócio como dono do centavo.

No formulário, a prévia espera o servidor. Enquanto isso, o bloco diz "Calculando a prévia…". Sem resposta, "Não foi possível calcular a prévia." e **Confirmar recebimento** não abre o diálogo. Trocar cliente ou valor pede a prévia de novo. A prévia não é anunciada a cada tecla: só quando o servidor responde, no mesmo espírito do "Valor lido".

O diálogo de confirmar o recebimento repete a prévia com o título **Prévia** e a frase de que as parcelas não serão gravadas. Resumo do que será gravado: mês, cliente, valor, data e recebedor. Botão **Confirmar recebimento**.

#### Divisão gravada

O mesmo desenho da lista de parcelas, com `h2` **Divisão gravada**. Sem o alerta de prévia. Nota fixa: "Estes valores não mudam se os sócios do cliente forem trocados depois."

#### Marca antes do ato

Diálogo. Título: "Marcar como estornado o recebimento de {cliente}?". Texto:

> O recebimento continua na lista, com a marca Estornado. Não surge outro lançamento nem valor negativo. O estorno do dinheiro fica fora do sistema. Este recebimento não entra na divisão.

Motivo opcional. Botão **Marcar como estornado**. Não é vermelho.

#### Marca depois do ato

**Resposta do responsável.** A divisão gravada não muda. A conta é o recebedor do recebimento. Cada outro sócio da divisão deve a essa conta a própria parcela. O sócio dono da conta não deve a própria parcela a si. Parcela zero não vira obrigação. A marca é única.

**PROPOSTA.** O mesmo diálogo, e antes do botão a lista **Quem deve à conta**. Frase por linha, não selo de saldo:

> {Sócio Beta} deve R$ 100,00 à conta {titular} · {Sócio Alfa}.

Exemplo do plano: R$ 300,00, três sócios, conta do Sócio Alfa, parcelas de R$ 100,00. A lista tem Sócio Beta e Sócio Gama. Sócio Alfa não aparece como devedor. Aviso fixo: "A divisão gravada não muda. Isto registra a dívida. Não confirma pagamento e não movimenta dinheiro."

Se a regra não gerar obrigação: "Nenhuma obrigação será gravada. A divisão gravada não muda." A marca ainda pode ser confirmada.

Depois de gravada, Administrador e Operador veem o bloco **Reembolso** com as obrigações já registradas, no mesmo texto, sem situação de pago. O Visualizador não vê esse bloco: a conta credora é o recebedor. Ele continua vendo **Estornado** e a **Divisão gravada**.

Segunda marca no mesmo recebimento: o diálogo avisa "Este recebimento já está estornado." e não oferece confirmar de novo.

### 2.9 Dia de vencimento no cliente

**Resposta do responsável.** Só o Administrador grava. O campo é um inteiro de 1 a 31 ou vazio. Vazio significa que ainda não informou. Trocar ou limpar o dia não reescreve recebimento nem parcela.

**PROPOSTA.** No formulário que já existe, depois de **Mensalidade padrão** e antes de **Observações**:

- Rótulo **Dia de vencimento**. Sem asterisco.
- Campo numérico, não um calendário. Aceita vazio.
- Ajuda: "Dia do mês, de 1 a 31. A competência mostra a data quando o mês tem esse dia."
- Erro: "Informe um dia de 1 a 31, ou deixe em branco."
- 29, 30 e 31 são aceitos. O formulário não avisa sobre fevereiro e não sugere o último dia do mês. **DECISÃO PENDENTE**, sem texto de tela.

Salvar só o dia usa o **Salvar** que já existe, sem diálogo novo. Se a edição já abre o diálogo porque sócios ou documento mudaram, o resumo inclui o dia quando ele também mudou.

No detalhe do cliente, os três papéis que leem o cliente veem o campo **Dia de vencimento** depois da mensalidade: o inteiro, ou "Não informado", no mesmo tratamento de nome fantasia vazio. Operador e Visualizador não têm campo editável. As rotas **Novo cliente** e **Editar** continuam **Sem permissão** para eles.

### 2.10 Operador nos cadastros, sem gravar

**PROPOSTA.** As páginas de sócio, recebedor e apelidos que o Administrador já usa passam a abrir para o Operador, com os mesmos dados, inclusive inativos, Pix, conta e apelido.

| Onde | O que some para o Operador |
|---|---|
| Lista de sócios | **Novo sócio** |
| Detalhe do sócio | **Editar**, **Inativar sócio**, **Reativar sócio** |
| Cartão de recebedores | **Novo recebedor**, **Editar**, **Inativar**, **Reativar** |
| Recebedor | O formulário editável. No lugar, a leitura em cartão: titular, situação, variações de nome, Pix e contas, ativos e inativos, com o mesmo texto que a ficha já mostra |
| Apelidos | Nada a esconder: a lista já é só leitura |

Rotas `/configuracoes/socios/novo`, `/editar` e `/recebedores/novo`: **Sem permissão** para o Operador. Não é formulário desabilitado.

O Visualizador nesses endereços continua em **Sem permissão**. Na ficha do cliente, para ele, nada muda além do dia de vencimento só de leitura.

### 2.11 O que a tela não grava e não mostra

Não grava: prévia, parcela enviada pelo navegador, percentual, Pix, conta, documento, comprovante, atraso, data de vencimento copiada por mês.

Não mostra: botão de abrir competência, mês anterior ao corrente, mês além do horizonte, Em conferência, Apurada, Liquidada, reabrir, compensar, pagar reembolso, lançamento negativo, dashboard de números.

---

## 3. Componentes

### Reutilizar

| Peça | Uso aqui |
|---|---|
| `PageHeader`, `Breadcrumbs`, `Card` | Todas as páginas novas |
| `Table` | Meses, vencimentos, recebimentos, parcelas |
| `Badge` | Situações, com ícone e texto. Sem variante nova |
| `StatusBadge` | Ativo e Inativo no bloco de vencimento e nos cadastros |
| `EmptyState`, `ErrorPanel`, `ContentSkeleton` | Vazio, erro e carregando |
| `FlashAlert` | Sucesso persistente, com Dispensar |
| `Alert` | Prévia, mês que já não aceita lançamento, erro de formulário, conflito |
| `ConfirmActionDialog`, `ReasonField` | Confirmar recebimento, gravar a divisão, marcar Estornado |
| `MoneyField` | Valor, com rótulo e ajuda desta fronteira |
| `ForbiddenState`, `PartnerNoScopeState` | Sem permissão e papel Sócio |
| `Field` do detalhe do cliente | Dados do recebimento e dia de vencimento |
| Lista de Pix e de conta do recebedor | Leitura do Operador, sem os botões da linha |

**PROPOSTA de selos**, só com variantes que já existem:

| Texto | Variante | Ícone |
|---|---|---|
| Mês corrente | `info` | `calendar-days` |
| Aberta | `info` | `calendar-days` |
| Divisão gravada | `outline` | `lock` |
| Confirmado | `success` | `circle-check` |
| Estornado | `outline` | `circle-minus` |

A cor acompanha o ícone. O estado é o texto.

### Composição nova, sem visual novo

**PROPOSTA.** Não criar componente de saldo, de KPI nem de confirmação digitada. A lista de parcelas é uma tabela curta dentro do cartão. O nome sugerido fica com o desenvolvedor. A composição é: título **Prévia** ou **Divisão gravada**, linhas sócio + valor, soma, e a nota de um centavo quando as parcelas diferirem.

Não há campo para digitar o mês como confirmação. O plano pede a lista antes de gravar, e o diálogo que já existe entrega essa lista. Digitar o identificador seria um controle que o produto ainda não tem.

---

## 4. Estados

| Estado | Onde | O que a pessoa vê |
|---|---|---|
| **Normal** | Listas e fichas | O conteúdo das seções 2.4 a 2.10 |
| **Vazio, horizonte** | Lista de competências, se o servidor não devolver mês | "Nenhuma competência neste horizonte." Sem botão de abrir |
| **Vazio, recebimentos** | Mês ou lista filtrada, sem linhas | "Nenhum recebimento em {mês}." Administrador e Operador, no mês aberto, mantêm **Lançar recebimento** no cabeçalho. Visualizador não tem ação. Com filtro sem resultado: "Nenhum recebimento encontrado." e **Limpar filtros** |
| **Vazio, vencimento** | Nenhum cliente com dia | "Nenhum dia de vencimento cadastrado." |
| **Vazio, prévia** | Cliente ainda sem valor válido | O bloco **Prévia** não aparece |
| **Vazio, recebedor** | Nenhum recebedor ativo de sócio ativo | "Nenhum recebedor ativo de sócio ativo." Confirmar permanece indisponível. **Ir para Sócios** só para o Administrador |
| **Vazio, cliente** | Nenhum cliente ativo | "Nenhum cliente ativo." **Ir para Clientes** só para o Administrador |
| **Carregando** | Troca de página, filtro, mês | `ContentSkeleton` só na área de conteúdo, depois de cerca de 300 ms. Tabela com `aria-busy="true"` e texto oculto "Carregando…". O shell fica |
| **Carregando, ação** | Botão do diálogo | Desabilitado, com "Confirmando…", "Marcando…" ou "Gravando…", largura estável |
| **Carregando, prévia** | Bloco da prévia | "Calculando a prévia…" |
| **Erro, página** | Falha ao carregar | `ErrorPanel`: "Não foi possível carregar as competências." (ou recebimentos, ou o recebimento). **Tentar novamente**. Código de suporte só no erro inesperado. Sem SQL, sem nome de tabela |
| **Erro, campo** | Formulário | Abaixo do campo, ligado por `aria-describedby`. Valores digitados permanecem. "Informe um valor maior que zero." "A data precisa cair em {mês de ano}." "Este cliente está inativo." "Este recebedor está inativo." "O sócio deste recebedor está inativo." |
| **Erro, prévia** | Servidor não devolveu a prévia | "Não foi possível calcular a prévia." **Tentar novamente** no bloco. O diálogo de confirmar não abre |
| **Erro, ato recusado** | Cliente sem sócio indicado | Diálogo aberto, aviso da seção 2.5, nada gravado |
| **Sucesso** | Depois de confirmar, marcar ou gravar | `FlashAlert` `success`, persistente, com **Dispensar**. Foco no título. Textos: "Recebimento confirmado." "Recebimento marcado como estornado." "Divisão gravada." O lançamento vai para a ficha do recebimento, não permanece num formulário pronto para segundo envio |
| **Sem permissão** | Papel fora da rota de gravar, ou Visualizador no formulário | `ForbiddenState`, título **Sem permissão** |
| **Sem escopo** | Papel Sócio | `PartnerNoScopeState`, igual ao de hoje |
| **Já não aceita lançamento** | Mês com divisão gravada, ou o endereço do formulário nesse mês | No mês: a frase da seção 2.5 e, para Administrador e Operador, **Lançar recebimento** desabilitado, com o motivo visível ao lado: "Esta competência já não aceita lançamento." Não depende de dica flutuante. No endereço do formulário: esse título, o texto "A divisão deste mês já foi gravada." e o link **Voltar para {mês}**. Sem campos |
| **Conflito** | Outra pessoa marcou ou alterou o recebimento | No diálogo: "Este recebimento foi alterado por outra pessoa. Recarregue os dados antes de continuar." e **Recarregar dados**. Se já está estornado: "Este recebimento já está estornado." |
| **Pendência** | — | Não há selo de pendência, de atraso nem de revisão nesta fronteira |

O carregamento do horizonte não é um estado de "abrindo competências".

---

## 5. Interações

| Ação | Quem | Confirmação | O que não acontece |
|---|---|---|---|
| Abrir mês, filtrar, abrir ficha | Quem lê | Nenhuma | — |
| Confirmar recebimento | Administrador, Operador | Diálogo com resumo, prévia rotulada, motivo opcional. Um envio por confirmação. Botão desabilitado enquanto espera | Segundo clique não vale como outro recebimento. Parcela do navegador não é enviada |
| Marcar Estornado antes | Administrador, Operador | Diálogo da seção 2.8 | Não cria linha, não cria valor negativo, não tira a linha da lista |
| Marcar Estornado depois | Administrador, Operador | O mesmo diálogo, com **Quem deve à conta** antes do botão | Não altera a divisão gravada, não confirma pagamento, não cria segunda obrigação |
| Gravar a divisão | Administrador | Diálogo com **O que será gravado** | Operador não vê o botão. Não há segundo ato na tela |
| Gravar o dia | Administrador | O salvar do cliente. Diálogo só se a edição já pedia, e então o resumo inclui o dia se ele mudou | Operador e Visualizador não têm o campo |
| Dispensar aviso, Cancelar, Voltar | Quem está na tela | Nenhuma | Cancelar não grava |

Foco inicial dos diálogos: **Cancelar**, como no diálogo que já existe. Esc fecha, exceto com a ação em andamento. Erro do servidor deixa o diálogo aberto e conserva o motivo digitado.

Sucesso de lançamento leva à ficha do recebimento. Sucesso da divisão permanece na competência, com o selo **Divisão gravada** e o aviso. Sucesso da marca permanece na ficha, com o selo **Estornado**.

A prévia do formulário e a lista **O que será gravado** podem divergir se os sócios mudarem no intervalo. Os títulos diferentes são o aviso. A tela não oferece "congelar sócios".

---

## 6. Responsividade

O corte continua o do cadastro: abaixo de 768 px é celular.

| Tela | Desktop e tablet | Celular |
|---|---|---|
| Competências | Tabela. Três colunas cabem | A mesma tabela. O nome do mês pode quebrar. Alvos de pelo menos 44 px no link |
| Vencimento | Tabela | Tabela. A célula de data vazia continua vazia |
| Recebimentos | Tabela | Lista de cartões, um por recebimento, como a lista de clientes: cliente, selo de situação, valor, data, recebedor só para quem pode, rótulo da divisão |
| Formulário | Coluna `max-w-2xl`. Ações em linha | Campos em coluna. Botões `h-11`, largura do conteúdo |
| Diálogos | O `AlertDialog` atual | Largura útil, corpo rolável, ações empilhadas |
| Prévia e divisão | Tabela sócio + valor | Cada sócio num bloco: nome e valor. A soma por último |
| Cadastro do Operador | Igual ao do Administrador, sem os botões | Igual |

Não há painel de números ao lado. Não há comportamento diferente de horário por largura de tela: o mês corrente vem do servidor.

---

## 7. Acessibilidade

- Um `h1` por página, o título do `PageHeader`. Blocos internos em `h2`.
- Selo com ícone decorativo (`aria-hidden`) e texto visível. Situação, prévia e divisão gravada não dependem só da cor.
- Valor em `tabular-nums`, alinhado à direita na tabela. Sem cor de saldo. Sem sinal de menos no estorno.
- **Prévia** e **Divisão gravada** são títulos, não só um fundo diferente.
- Rótulo visível em todo campo. Ajuda ligada por `aria-describedby`. Erro com `aria-invalid`.
- A prévia atualizada vai para uma região `role="status"`, uma vez por resposta do servidor, não a cada tecla.
- Tabelas com `caption` oculto visualmente. Na de vencimento: "Dia de vencimento dos clientes neste mês. A data só aparece quando o dia cabe no mês." Isso descreve a tabela. Não escreve uma frase dentro da célula vazia.
- Célula de data vazia: vazia também para o leitor de tela. Sem texto substituto.
- Coluna Recebedor ausente para o Visualizador também na árvore acessível. Não fica só escondida visualmente.
- Diálogo: foco preso, foco inicial em **Cancelar**, foco de volta ao botão que abriu, ou ao título se esse botão sumiu. Depois do sucesso, foco no título, como o `FlashAlert` já faz.
- Botão desabilitado de lançamento no mês fechado permanece alcançável, com o motivo no `aria-describedby`, além da frase visível.
- Ordem de tabulação segue a ordem visual. Sem atalho novo.
- Contraste dos textos secundários e dos selos `outline` e `info` no mínimo 4,5:1, como no cadastro. Inativo e Estornado não ficam legíveis só pela cor.
- Movimento do esqueleto respeita `prefers-reduced-motion`, como o `Skeleton` atual.

---

## 8. Critérios verificáveis

1. A lista de competências mostra o mês corrente de Brasília até o mesmo mês dois anos à frente, inclusive, sem botão de abrir competência e sem mês anterior.
2. O mês corrente não muda quando o fuso do navegador é outro. Um instante que em UTC já é o dia seguinte e em Brasília ainda é o dia anterior continua no mês de Brasília.
3. Administrador e Operador confirmam recebimento com competência, cliente ativo, valor, data civil do mês e recebedor ativo de sócio ativo. Visualizador e Sócio não chegam ao formulário.
4. A confirmação mostra a divisão igual com o título **Prévia** e diz que ela não será gravada. Depois de gravar, o recebimento está **Confirmado** e a consulta, antes do ato, continua chamando a divisão de **Prévia**.
5. Valor menor que a mensalidade é aceito na tela, sem aviso de teto. Dois recebimentos do mesmo cliente no mesmo mês são dois envios e duas linhas.
6. Marcar Estornado antes do ato deixa a linha na lista, com a marca, sem valor negativo e sem segunda linha. A divisão dessa linha não aparece como prévia.
7. Só o Administrador vê **Gravar a divisão**. O diálogo lista o que será gravado antes de confirmar, inclusive o caso sem recebimento. Operador não vê o botão.
8. Depois do ato, o bloco se chama **Divisão gravada**, o mês não oferece lançamento, e a frase "Esta competência já não aceita lançamento." está visível para Administrador e Operador.
9. Marcar Estornado depois do ato mostra, antes de confirmar, quem deve quanto à conta. A divisão gravada mostrada depois tem os mesmos valores. Não há ação de pagar.
10. O Visualizador vê competência, recebimento, prévia na consulta e divisão gravada. Não vê recebedor, Pix, conta, apelido, reembolso nem auditoria. Não vê botão de lançar, marcar ou gravar.
11. O Operador vê sócio, recebedor, Pix, conta e apelido, ativos e inativos, sem botão de gravar. As rotas de criar e editar mostram **Sem permissão**.
12. O papel Sócio permanece em **Acesso de sócio ainda não disponível**.
13. Só o Administrador edita o dia de vencimento. A competência mostra a data quando o dia cabe no mês. Quando não cabe, mostra o dia e a data fica vazia, sem frase de atraso e sem último dia do mês.
14. Nenhuma destas telas mostra atraso, bloqueia lançamento por vencimento, ou usa Recebido, Devido e Saldo.
15. Estados cobertos: vazio, carregando, erro, sucesso persistente, sem permissão, e competência que já não aceita lançamento.
16. `/apuracao`, o dashboard, compensações, importação, pendências, usuários e parâmetros seguem como antes, inclusive placeholder.
17. Exemplos e textos de amostra usam somente nomes fictícios.
18. Motivo vazio não impede confirmar, marcar nem gravar a divisão. Com motivo, o campo está no diálogo.
