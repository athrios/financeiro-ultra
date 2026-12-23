# Plano de execução — competência, recebimento e divisão gravada

Data: 16/12/2026.  
Este arquivo é **proposta**. Não cria RAT, não altera o Brain, não altera plano aprovado e não aplica atualização no banco hospedado. Implementar, modelar ou desenhar tela de produção só depois de aprovação explícita do responsável sobre este arquivo.

Aprovar este arquivo aprova as linhas marcadas como **proposta** na seção 11. Não responde as decisões pendentes e não as transforma em regra oficial.

Como ler cada afirmação:

- **Fato** — o que o código ou um documento já existente mostra.
- **Resposta do responsável** — texto de 16/12/2026 em `docs/diagnostico/02-diagnostico-e-plano-continuidade.md`, seção «Respostas do responsável». Manda neste plano. Ainda não é RAT.
- **Proposta** — escolha técnica deste arquivo. Passa a valer para a implementação se o responsável aprovar este plano.
- **Decisão pendente** — o plano descreve o trecho até o limite e para. Não escolhe o efeito.

Fontes, nesta ordem: o diagnóstico de continuidade (respostas de 16/12/2026), o estudo de arquitetura, `brain-mensalidades-rateio/11-Decisoes.md`, `brain-mensalidades-rateio/09-Competencias-e-Liquidacao.md`, e o código das camadas em que a fronteira encaixa.

## 1. Objetivo

Entregar, depois da aprovação deste arquivo, o ciclo em que as competências dos próximos dois anos já nascem abertas, o Administrador ou o Operador confirma um recebimento manual com prévia da divisão igual, o usuário pode marcar Estornado como registro, e o Administrador faz a apuração que grava a divisão 1/n dos recebimentos confirmados e não estornados desde a apuração anterior. Se a marca vier depois dessa gravação, a divisão não é reescrita: a conta que devolveu o dinheiro passa a ter, dos outros sócios, o reembolso das parcelas já gravadas.

O sistema continua só no controle gerencial. Não movimenta dinheiro.

## 2. Estado atual

**Fato.** O que está de pé é acesso e cadastro: convite, senha, papéis, sócios, recebedores, clientes, auditoria e envio de comprovante por API, sem tela de importação. Competência, recebimento, divisão gravada, apuração, compensação e liquidação não existem no código ativo (`docs/diagnostico/02-diagnostico-e-plano-continuidade.md`, situação e «O que ainda não existe»; `docs/diagnostico/01-estudo-arquitetura.md`, seções 2.5 e 3.3).

**Fato.** As rotas `/competencias`, `/recebimentos` e `/apuracao` renderizam o placeholder «Módulo ainda não disponível» (`src/app/(app)/competencias/page.tsx`, `src/app/(app)/recebimentos/page.tsx`, `src/app/(app)/apuracao/page.tsx`, `src/components/shell/module-page.tsx`). No menu, as três aparecem para Administrador, Operador e Visualizador com `available: false` (`src/lib/navigation.ts`). O papel Sócio não entra no menu e não vê dado de negócio (`src/server/authorization.ts`).

**Fato.** Não há tabela de competência, recebimento, alocação, compensação ou liquidação. As migrations ativas param em `supabase/migrations/20261125000400_cad_client_rpcs.sql`. O legado em `docs/legado/07-10/` fica fora do `db reset` e do build (RAT-D012; estudo, seção 2.9).

**Fato.** O cliente guarda `default_monthly_value numeric(14,2)` maior que zero e as indicações em `client_partners`, sem percentual, peso ou vigência (`supabase/migrations/20261125000200_cad_tables.sql`). A mensalidade do cliente não cria recebimento. Não há coluna de vencimento.

**Fato.** Operador e Visualizador leem clientes, indicações e nomes de sócios (`clients_select_business`, `client_partners_select_business`, `partners_select_business`). Recebedor, identificador e apelido de sócio são leitura só do Administrador (`receivers_select_admin` e políticas vizinhas na mesma migration). A escrita de cadastro passa por `private.require_admin()`. `src/server/cadastros/authorize.ts` só deixa passar `ADMINISTRATOR`.

**Fato.** O dinheiro de domínio está em centavos inteiros (`src/domain/shared/money.ts`). `splitEqually` divide 1/n com soma exata e diferença máxima de 1 centavo, sem gravar percentual (`src/domain/shared/equal-split.ts`). Hoje só os testes a chamam (`src/domain/shared/equal-split.test.ts`). `describeEqualDivision` só monta o texto do cadastro (`src/domain/cadastros/division.ts`).

**Fato.** A interface formata instante em `America/Sao_Paulo` (`src/lib/format-date.ts`). Esse formato não escolhe o mês da competência. Não há corte de mês civil no domínio nem no banco.

**Fato.** A auditoria é append-only, com motivo opcional (`supabase/migrations/20261023000200_audit.sql`, `private.set_audit_context`). Leitura da trilha: só Administrador. Não há tela de auditoria.

**Fato.** Inativar recebedor não inativa Pix nem conta (estudo, seção 2.5; migration `20261125000300_cad_partner_receiver_rpcs.sql`). Cliente ativo exige ao menos uma indicação ativa. Troca de sócios do cliente vale a partir da alteração e fica na auditoria. Limites de cadastro (RAT-D026) são conferidos no banco.

**Resposta do responsável.** Em 16/12/2026 o responsável afirmou que as atualizações dos cadastros já foram aplicadas no Supabase. O estudo não abriu o banco. Este plano não manda conferir de novo e não manda aplicar migration de produção.

**Fato.** O texto ativo de competências descreve os estados Aberta, Em conferência, Apurada e Liquidada, além da reabertura (`brain-mensalidades-rateio/09-Competencias-e-Liquidacao.md`). Apurada, nesse texto, inclui compensações calculadas. Liquidada encerra a competência depois das compensações. Nada disso está no código.

## 3. Escopo

### Incluído

- Competências do horizonte de dois anos à frente, já abertas, sem ação humana de abrir.
- Lançamento manual do recebimento: competência, cliente, valor, data civil e recebedor.
- Prévia da divisão igual na confirmação, sem gravar histórico.
- Marca Estornado, só registro. Antes da apuração, o recebimento fica de fora da divisão. Depois da divisão gravada, a conta do recebimento passa a ser reembolsada pelos outros sócios no valor das parcelas já deles.
- Apuração restrita a este ato: gravar a divisão 1/n dos recebimentos confirmados e não estornados desde a apuração anterior, e gravar o instante em que essa divisão passa a poder ser liquidada depois.
- Leitura do Operador igual à do Administrador: cadastros, recebedores, Pix, conta, apelidos, comprovantes e auditoria. Sem gravação de cadastro e sem apuração.
- Auditoria dessas ações, papéis conferidos de novo no banco, testes com dados fictícios, e os arquivos de migration preparados no repositório.

### Fora deste plano

- Compensação geral, liquidação e o checklist de liquidar descrito em `09`. O reembolso do Estornado entra; o módulo de compensar saldos não.
- Apuração completa: saldo, devido, compensação calculada, dashboard com números.
- Os estados Em conferência e Liquidada, e a reabertura, como fluxo operável. O texto de `09` permanece no Brain; esta fronteira não o transforma em tela nem em transição.
- Confirmação de que o reembolso já foi pago. O sistema registra a dívida. O dinheiro continua fora, como na RAT-D007. A tela de liquidar não entra.
- Consequência de a data de vencimento ter passado, e o dia 29, 30 ou 31 num mês que não tem esse dia. O Administrador cadastra o dia no cliente. Atraso e ajuste de mês curto não são inventados.
- Importação, OCR, fila de pendências, vínculo de comprovante ao recebimento e tela de importação. A API de arquivo permanece como está.
- Tela de usuários, tela de parâmetros e o que o sócio vê.
- Troca de sócio em lote, vigência da composição, exclusão física de cadastro.
- Dado real, publicação e aplicação de migration no banco hospedado.
- Código de feature. Este arquivo não batiza a fronteira.
- Copiar o legado (`docs/legado/07-10/`), percentual configurável ou papéis antigos.
- Camada extra de segurança além do uso interno (RAT-D020).

## 4. Regras que o plano obedece

| Regra | Origem |
|---|---|
| O sistema registra o controle gerencial depois do recebimento e não movimenta dinheiro. | RAT-D001 |
| Cliente, recebedor e sócio são conceitos separados. Quem recebeu não precisa ser um dos sócios indicados no cliente. | RAT-D002 |
| Apuração e liquidação acontecem dentro de uma competência. Nesta fronteira entra só o ato de apuração descrito na seção 5. A liquidação fica fora. | RAT-D003; resposta de 16/12/2026 (M-01) |
| A divisão efetiva fica gravada e, depois de gravada, não se reescreve. | RAT-D006; resposta de 16/12/2026 (M-01) |
| Mudança financeira relevante fica na auditoria. O motivo é gravado quando informado e a ação segue sem ele. | RAT-D009; RAT-D021 |
| Empresa única, sem identificador de organização. | RAT-D010 |
| Papéis: Administrador, Operador, Visualizador e login de Sócio. Em dúvida, negar. O Sócio continua sem dado de negócio. | RAT-D011; resposta de 16/12/2026 (quem lança; P-02b permanece pendente e não é reaberta) |
| O código antigo fica só como referência. | RAT-D012 |
| Divisão sempre 1/n entre os sócios indicados no cliente. Sem percentual armazenado, sem padrão por sócio e sem divisão própria do cliente. | RAT-D015. RAT-D004 está revogada. RAT-D005 segue só na escolha de quais sócios participam. |
| Vocabulário: Sócio, Cliente, Recebedor. | RAT-D017 |
| Seeds, testes e exemplos só com nomes fictícios. | RAT-D019; resposta de 16/12/2026 (dados) |
| Uso interno: convite, papéis no banco, auditoria, comprovante privado, segredo fora do código. | RAT-D020 |
| Todo recebedor pertence a um sócio. | RAT-D023 |
| Cliente ativo tem ao menos um sócio. Mensalidade do cliente é maior que zero. Troca de sócios vale a partir da alteração; o que já foi gravado na divisão não muda. | RAT-D025; RAT-D006 |
| Limites de apelidos, variações, Pix e contas continuam conferidos no banco. Esta fronteira não abre escrita nova de cadastro. | RAT-D026 |
| Recebimento pode ser menor que a mensalidade do cliente. | Resposta de 16/12/2026 (P-09) |
| O mesmo cliente pode ter mais de uma mensalidade na mesma competência. | Resposta de 16/12/2026 (P-10) |
| O estorno do dinheiro acontece fora do sistema. No sistema o usuário marca Estornado, só para registro. Não há lançamento compensatório. | Resposta de 16/12/2026 (P-11) |
| Quando a divisão já foi gravada, a conta que fez o estorno é reembolsada pelos outros sócios proporcionalmente. A proporção é a parcela já gravada de cada um. A divisão gravada não é reescrita. | Resposta do responsável em 16/12/2026, depois do P-11 |
| A competência tem data de vencimento por cliente. O dia de cada cliente é cadastrado pelo Administrador. | Resposta de 16/12/2026 (P-12) e complemento do mesmo dia |
| O relógio é o horário de Brasília, `America/Sao_Paulo`. O mês civil de Brasília corta recebimento, vencimento e o horizonte de competências. | Resposta de 16/12/2026 (P-19) |
| O Administrador muda o estado da competência. Ninguém abre competência à mão. As competências permanecem abertas por 2 anos à frente. | Resposta de 16/12/2026 (P-21) |
| Na confirmação do recebimento há prévia, sem gravar o histórico. A divisão igual é gravada na apuração, para o que entrou desde a apuração anterior. A apuração determina o instante em que essa divisão passa a poder ser liquidada depois. | Resposta de 16/12/2026 (M-01) e a leitura registrada no diagnóstico de continuidade |
| Administrador e Operador lançam. O Operador visualiza tudo o que o Administrador visualiza. Visualizador não lança e não entra nessa leitura. | Resposta de 16/12/2026 (quem lança e visualização do Operador) |
| Nenhuma forma de guardar o centavo restante foi escolhida. | Resposta de 16/12/2026 (P-17) |

**Fato carregado, sem regra nova.** Reconhecimento futuro de comprovante, quando existir, só casa recebedor ativo e sócio ativo. Inativar recebedor não desliga Pix nem conta. Esta fronteira não faz reconhecimento. O seletor do lançamento, na proposta da seção 11, só oferece recebedor ativo de sócio ativo, para não contradizer esse limite quando o reconhecimento chegar.

## 5. Fluxo

### 5.1 Competências já abertas

**Resposta do responsável.** Ninguém abre competência à mão. As competências permanecem abertas por 2 anos à frente. O mês é o mês civil de `America/Sao_Paulo`.

**Proposta.** Uma função do banco, idempotente, garante uma competência por mês civil desde o mês corrente em `America/Sao_Paulo` até o mesmo mês dois anos à frente, inclusive. Exemplo: em dezembro de 2026, de dezembro de 2026 a dezembro de 2028. O «hoje» dessa conta é o instante atual convertido para `America/Sao_Paulo`, nunca a data UTC nem o fuso da máquina. Competência que já existe não é recriada nem reaberta por essa função. Mês anterior ao corrente não é criado por ela. A função roda ao abrir a lista de competências e antes de confirmar um recebimento. A criação de uma competência que ainda não existia fica na auditoria com origem de sistema. Chamada que não insere nada não gera trilha nova.

**Proposta.** Cada competência nasce aberta: aceita lançamento. A única mudança de estado desta fronteira é o ato da seção 5.5, feito pelo Administrador. Depois desse ato a competência deixa de aceitar lançamento novo. Liquidação e compensação continuam fora desse ato.

**Fato do texto ativo, não operado aqui.** `09` nomeia Em conferência, Apurada (com compensações) e Liquidada, e descreve reabertura. A leitura do diagnóstico de continuidade diz que o Administrador passaria a competência a esses estados e reabriria. Este plano guarda o ator (só o Administrador muda o estado) e o horizonte. Não opera conferência, liquidação nem reabertura, porque liquidação e compensação estão fora e as condições desses passos não foram fechadas em 16/12/2026 além da frase do P-21.

### 5.2 Lançamento manual

**Resposta do responsável.** Administrador e Operador lançam. O recebimento pode ser menor que a mensalidade. O mesmo cliente pode ter mais de um recebimento na mesma competência. A data cai no mês civil de Brasília.

**Proposta.** Confirmar grava um recebimento com: competência, cliente, valor, data civil do pagamento e recebedor. O valor é texto decimal no caminho do banco, como a mensalidade já é, maior que zero, no máximo duas casas, dentro de `numeric(14,2)`. O plano não impõe teto igual à mensalidade: P-09 permite valor menor, e P-10 permite outro recebimento ao lado. Valor zero ou negativo não entra, porque o lançamento compensatório foi recusado e a mensalidade oficial já é maior que zero.

**Proposta.** A data do pagamento é `date`, dia civil informado pela pessoa, sem hora. O mês dessa data é o mês da competência. Data fora do mês da competência escolhida é recusada. Data em mês que não tem competência existente é recusada: ninguém abre mês à mão, e a manutenção só completa o horizonte para a frente.

**Proposta.** O seletor oferece cliente ativo e recebedor ativo cujo sócio está ativo. O servidor recusa cliente inativo, recebedor inativo ou sócio inativo. Cliente ativo já tem, pela regra de cadastro, ao menos um sócio indicado ativo. O recebedor não precisa ser um dos sócios indicados no cliente (RAT-D002).

**Proposta.** Dois recebimentos do mesmo cliente na mesma competência são duas confirmações. Não há chave única de cliente por competência. Um segundo clique na mesma confirmação não vale como segunda mensalidade: a tela confirma uma vez por envio; outra mensalidade é outro envio explícito.

**Fato.** Visualizador e Sócio não lançam. O Sócio segue sem dado de negócio.

### 5.3 Prévia

**Resposta do responsável.** Na confirmação há prévia. Ela não grava o histórico.

**Proposta.** Antes de gravar, a tela mostra a divisão igual do valor entre os sócios com indicação ativa naquele cliente naquele instante, em reais, calculada por `splitEqually`. A chave de desempate da prévia pode ser provisória, porque a prévia não é histórico. O servidor recalcula na confirmação e descarta as parcelas: grava o recebimento como Confirmado e não grava linha de divisão. Qualquer parcela enviada pelo navegador é ignorada.

**Proposta.** Enquanto a divisão não foi gravada, uma consulta pode recalcular a prévia e precisa rotulá-la como prévia. Isso não é a divisão gravada.

### 5.4 Marca Estornado, antes da apuração

**Resposta do responsável.** O estorno do dinheiro é fora do sistema. No sistema a marca é só registro. Não há lançamento compensatório.

**Proposta.** Administrador e Operador marcam Estornado num recebimento Confirmado que ainda não entrou em divisão gravada. O recebimento permanece na lista, com a marca. Não surge outra linha, não surge valor negativo e a auditoria registra a mudança. Motivo, se informado, vai para a trilha.

**Proposta.** A apuração deixa de fora todo recebimento Estornado.

### 5.4.1 Marca Estornado, depois da divisão gravada

**Resposta do responsável.** A conta que fez o estorno precisa ser reembolsada pelos outros sócios proporcionalmente.

**Leitura.** A conta é o recebedor do recebimento. Os outros sócios são os da divisão já gravada, exceto o sócio dono dessa conta. Cada um deve a essa conta o valor da própria parcela já gravada. O sócio dono da conta não recebe a própria parcela de volta: ele devolveu o valor inteiro ao pagador, fora do sistema, e os outros devolvem só a parte deles. Exemplo: R$ 300, três sócios, conta do sócio A. Parcelas de R$ 100. Depois da marca, B deve R$ 100 à conta de A e C deve R$ 100 à conta de A. A não deve nada a si. Se o sócio da conta não estiver na divisão, cada sócio da divisão deve a própria parcela, e a soma fecha o valor do recebimento.

**Proposta.** Administrador e Operador podem marcar Estornado também depois do ato. As parcelas gravadas permanecem. Não surge recebimento novo, não surge valor negativo e a soma das parcelas não muda. Surge uma obrigação por sócio devedor, com o valor da parcela já gravada e a conta credora do recebimento. O centavo que já está numa parcela continua nela. O dinheiro do reembolso não é movimentado aqui. Confirmar que os outros já pagaram fica para a liquidação, fora deste plano.

**Proposta.** A marca é única. Recebimento já Estornado não gera segunda obrigação.

### 5.5 Apuração que grava a divisão

**Resposta do responsável.** A divisão igual fica gravada na apuração, para o que entrou desde a apuração anterior. Esse ato determina o instante em que a divisão passa a poder ser liquidada depois. Depois de gravada, a RAT-D006 impede reescrever.

**Proposta.** Só o Administrador executa o ato, numa competência ainda aberta. O conjunto é: recebimentos daquela competência, Confirmados, não Estornados, ainda sem divisão gravada. Na primeira apuração da competência, «desde a anterior» significa todos os que cumprem esse conjunto, porque não há divisão anterior.

**Proposta.** Para cada recebimento do conjunto, a divisão é 1/n entre os sócios com indicação ativa no cliente no momento do ato. As parcelas são as de `splitEqually`, com a chave de desempate estável igual ao identificador do recebimento. A soma das parcelas é o valor do recebimento. A diferença entre parcelas é no máximo 1 centavo. Grava-se o valor em dinheiro de cada sócio. Não se grava percentual.

**Proposta.** Se algum recebimento do conjunto estiver num cliente sem indicação ativa, o ato inteiro é recusado e nada é gravado. O cadastro impede cliente ativo sem sócio; o ato não inventa sócio para o caso restante.

**Proposta.** O ato grava um instante (`timestamptz`) na competência. Esse instante é o momento em que a divisão passa a poder ser liquidada numa etapa futura. A tela mostra esse instante em `America/Sao_Paulo`. A etapa futura de liquidação não faz parte deste plano.

**Proposta.** Concluído o ato, as parcelas não aceitam correção, e a competência não aceita outro ato nem lançamento novo. A marca Estornado continua disponível e segue a seção 5.4.1. Trocar os sócios do cliente depois disso não altera as parcelas gravadas nem as obrigações já criadas.

**Proposta.** A prévia da confirmação usa as indicações daquele instante e não fica gravada. Se as indicações mudarem antes do ato, a divisão gravada usa as indicações ativas na hora do ato. A divergência entre a prévia e o gravado é consequência de gravar só na apuração. O conjunto de sócios não é congelado na confirmação, porque isso seria histórico antecipado.

**Fato.** Compensação e liquidação não são calculadas nem confirmadas neste ato.

### 5.6 Vencimento por cliente

**Resposta do responsável.** A competência tem data de vencimento por cliente. O relógio de Brasília corta essa data. Quem cadastra o dia de cada cliente é o Administrador.

**Leitura.** O dia fica no cliente, informado pelo Administrador. Na competência, a data daquele cliente é esse dia dentro do mês civil da competência. Operador e Visualizador não cadastram o dia.

**Proposta.** O cliente ganha um dia de vencimento, inteiro de 1 a 31, gravado só pelo Administrador na tela de cliente que já existe. Enquanto o Administrador não informa, a competência não mostra data. Quando informa, a competência mostra a data civil correspondente, sem hora. A tela não mostra atraso, não bloqueia lançamento e não muda estado por causa dessa data.

**Decisão pendente.** O que acontece quando a data passa não foi dito. Também não foi dito o que vale se o mês não tem o dia cadastrado, como 31 em fevereiro. O plano não escolhe o último dia do mês nem recusa o cadastro. O lançamento e a apuração não dependem disso.

## 6. Impacto

### Domínio

**Fato.** `src/domain/shared/` já tem centavos, maior resto e `splitEqually`. `src/domain/cadastros/` não é o lugar do recebimento.

**Proposta.** Funções puras novas, ao lado do dinheiro já existente, para: mês civil de um instante em `America/Sao_Paulo`; horizonte de dois anos a partir desse mês; conferir se uma data civil pertence ao mês da competência; montar o conjunto que a apuração divide (confirmado, não estornado, ainda sem parcela gravada). A prévia e o ato chamam `splitEqually`. `describeEqualDivision` continua sendo texto de cadastro. `equalDisplayPercentages` continua só para exibição e não é gravado.

### Dados

**Fato.** Escrita de negócio hoje é função `SECURITY DEFINER` no schema `private`, com checagem de papel na primeira instrução, auditoria pela trilha existente e RLS sem política de escrita para `authenticated`.

**Proposta.** A modelagem fecha nomes e colunas. O plano pede só o que o fluxo usa:

- Competência: mês civil único, estado aberto ou divisão já gravada, instante da divisão quando o ato ocorreu. Sem `organization_id`.
- Vencimento: um dia, de 1 a 31, no cliente, gravado só pelo Administrador. A data mostrada na competência é esse dia no mês civil dela. Sem coluna repetida por competência.
- Recebimento: competência, cliente, recebedor, valor `numeric(14,2)`, data civil, estado Confirmado ou Estornado, concorrência no estilo `assert_version` do cadastro.
- Divisão gravada: a tabela de alocação já nomeada na RAT-D006 (`receipt_allocations`), com recebimento, sócio e valor em dinheiro. Sem coluna de percentual e sem coluna de ajuste. Depois de gravada, atualização e exclusão são recusadas no banco.
- Reembolso do Estornado: uma obrigação por sócio devedor, apontando o recebimento, o sócio, o valor da parcela já gravada e a conta credora. Sem valor novo e sem percentual.

Não entram tabela de compensação geral, de liquidação, de percentual nem de organização. A forma do centavo restante fica na proposta da seção 11, para a modelagem fechar sem virar RAT.

**Proposta.** Lançamento e marca Estornado exigem Administrador ou Operador no banco (`private.can_operate()`). O ato da apuração exige Administrador (`private.is_admin()`). Leitura de competência, recebimento, divisão gravada e reembolso segue `private.can_read_business()`. O papel Sócio continua sem linha. `anon` continua sem privilégio.

**Proposta.** O Operador lê as mesmas tabelas de cadastro, recebedor, identificador, apelido e auditoria que o Administrador lê. A escrita dessas tabelas continua só no Administrador. O Visualizador não ganha essa leitura: clientes, indicações e comprovante seguem como hoje para ele. O seletor do lançamento continua oferecendo só recebedor ativo de sócio ativo. A tela de consulta do Operador mostra também os inativos, Pix, conta e apelido.

**Proposta.** As migrations novas ficam em `supabase/migrations/`, depois de `20261125000400_cad_client_rpcs.sql`. São preparadas no repositório. Não são aplicadas no Supabase hospedado.

### Servidor

**Fato.** Server Actions de cadastro estão em `src/app/(app)/**/actions.ts` e chamam `src/server/`. A página não é a barreira: cada ação confere a sessão, e o banco confere de novo.

**Proposta.** Ações novas seguem esse desenho. A autorização de lançamento aceita Administrador e Operador. A autorização do ato aceita só Administrador. O cálculo gravado acontece dentro da função do banco, com a mesma regra de `splitEqually`. Um teste mostra que a parcela gravada coincide com `splitEqually` para o mesmo valor, os mesmos sócios e a mesma chave. O navegador não envia a parcela que será gravada.

### Telas

**Fato.** O shell, os estados de acesso e o placeholder já existem. O Dashboard em `/` é vazio de propósito.

**Proposta.** Depois do desenho aprovado no handoff de UI, `/competencias` e `/recebimentos` deixam o placeholder para Administrador, Operador e Visualizador, no menu que já existe. A lista de competências mostra o horizonte e o estado. O lançamento tem prévia rotulada como prévia e, depois do ato, mostra a divisão gravada. A marca Estornado aparece no recebimento confirmado, antes e depois do ato. Depois do ato, a tela mostra quem deve quanto à conta, antes de gravar a marca. O ato fica na competência, visível só para o Administrador, com a lista do que será gravado antes de confirmar.

`/apuracao` permanece «Em breve». O texto de apoio de Competências, hoje «Abertura, conferência, apuração, liquidação e reabertura», passa a descrever só o que esta fronteira faz, para a tela não prometer liquidação.

O papel Sócio permanece na tela de sem escopo. Dashboard, compensações, importação, pendências, usuários e parâmetros permanecem como estão.

### Papéis

| Ação | Administrador | Operador | Visualizador | Sócio |
|---|---|---|---|---|
| Ver competências, recebimentos e divisão já gravada | sim | sim | sim | não |
| Ver cadastros, recebedores, Pix, conta, apelidos e auditoria | sim | sim | não | não |
| Confirmar recebimento | sim | sim | não | não |
| Ver prévia | sim | sim | sim, só na consulta | não |
| Escolher recebedor no lançamento | sim | sim | não | não |
| Marcar Estornado antes da divisão gravada | sim | sim | não | não |
| Marcar Estornado depois da divisão gravada | sim; gera o reembolso da seção 5.4.1 | sim; gera o reembolso da seção 5.4.1 | não | não |
| Executar o ato que grava a divisão | sim | não | não | não |
| Abrir competência à mão | não existe | não existe | não existe | não existe |
| Cadastrar o dia de vencimento do cliente | sim | não | não | não |
| Cadastro de sócio, recebedor e cliente | como hoje | como hoje | como hoje | não |

### Auditoria

**Proposta.** Confirmar recebimento, marcar Estornado e executar o ato geram trilha append-only, com autor, papel, origem e correlação, pelo mecanismo já existente. Motivo opcional. A criação automática de competência entra como evento de sistema, uma vez por competência criada. A trilha não é apagada. Não há tela nova de auditoria. Documento, Pix e conta não entram na trilha do recebimento, porque o lançamento não grava esses campos.

### Testes

**Fato.** O banco tem pgTAP em `supabase/tests/database/`. O domínio tem Vitest, inclusive `equal-split.test.ts`. Não há teste de competência ou recebimento, porque o módulo não existe.

**Proposta.** Vitest cobre mês civil na virada UTC/`America/Sao_Paulo`, o horizonte, o conjunto da apuração e o uso de `splitEqually` na prévia. pgTAP cobre papéis, a recusa de parcela gravada pelo cliente, recebimento menor que a mensalidade, dois recebimentos do mesmo cliente, Estornado de fora do conjunto, soma das parcelas, imutabilidade, recusa do segundo ato, o reembolso da seção 5.4.1 sem alterar as parcelas, ausência de lançamento compensatório e a leitura do Operador nas tabelas que o Administrador já lê, com a escrita recusada. Nomes fictícios apenas. Nenhum teste novo depende de dado real nem de segredo.

## 7. Plano incremental

Cada passo só começa quando o anterior tem o resultado verificável. O passo 0 é a porta. Sem a aprovação, os passos 1 a 6 não começam.

### 0. Aprovação deste arquivo

Quem atua: responsável pelo produto.

Resultado verificável: aprovação explícita, ou pedido de ajuste. Ajuste volta a este arquivo. Silêncio não é aprovação. Aprovar não responde as decisões pendentes da seção 11.

**Aprovado para a modelagem em 16/12/2026.** O responsável disse «Vamos prosseguir» depois de ser informado de que a etapa seguinte era a aprovação deste arquivo. Isso autoriza o passo 1. Não responde o efeito de a data de vencimento passar nem o dia 29, 30 ou 31 num mês curto. Não autoriza aplicar migration no banco hospedado nem publicar.

### 1. Modelagem

Quem atua: `modelagem-dados`, depois do passo 0.

Resultado verificável: modelagem escrita que comporta competência, o dia de vencimento no cliente, recebimento, divisão gravada e o reembolso do Estornado, com RLS, funções e imutabilidade descritos na seção 6. Sem percentual, sem compensação geral, sem liquidação e sem tabela além dessas. A forma do centavo fica marcada como proposta. Nenhuma migration é aplicada no banco hospedado.

**Escrito em 16/12/2026:** `docs/diagnostico/04-modelagem-dados.md`, apta para implementação. As duas pendências de vencimento continuam abertas e não bloqueiam o fluxo.

### 2. Fluxo das telas

Quem atua: `design-ui-ux`, depois da modelagem.

Resultado verificável: fluxo desenhado de competências e recebimentos para os papéis da seção 6, com prévia, marca Estornado, ato do Administrador, estado vazio, erro e o rótulo que separa prévia de divisão gravada. Ainda sem código de produção. `/apuracao` continua placeholder. O papel Sócio continua sem dado.

**Escrito em 16/12/2026:** `docs/diagnostico/05-ui-ux.md`.

### 3. Implementação

Quem atua: `desenvolvedor`, depois da modelagem, do fluxo e da aprovação do passo 0.

Resultado verificável: código, testes e migrations no repositório; a suíte local cobre os critérios da seção 8 que não estão bloqueados por pendência; dados fictícios. O desenvolvedor não aplica migration no banco hospedado, não publica e não aprova a própria entrega.

### 4. Segurança

Quem atua: `seguranca`, depois da implementação. Não corrige o código.

Resultado verificável: parecer escrito sobre papéis, RLS, a leitura ampla do Operador sem escrita, funções com privilégio elevado, imutabilidade da divisão, auditoria e a recusa da marca depois do ato. Achado alto ou crítico volta ao desenvolvedor e pede novo parecer.

### 5. Validação

Quem atua: `qa`, independente. Não corrige o que avalia.

Resultado verificável: veredito escrito contra a seção 8, incluindo centavos, papéis, cliente ou sócio inativo, a virada do mês civil, a marca Estornado antes do ato e o reembolso depois do ato. Reprovação, ou risco alto ou crítico ainda aberto, volta ao desenvolvedor e pede nova validação.

### 6. Relatório

Quem atua: `relator`, depois da validação aceita e sem achado alto ou crítico em aberto.

Resultado verificável: texto curto com o que ficou pronto, o que ficou de fora e as pendências que continuam.

## 8. Critérios de aceite

Estes critérios valem para a implementação aprovada. Onde a seção 11 marca decisão pendente, o critério é a parada descrita, não um efeito inventado.

1. Com o relógio em `America/Sao_Paulo`, existem competências abertas do mês civil corrente até o mesmo mês dois anos à frente, inclusive, sem controle de abrir competência.
2. Um instante que em UTC já é o dia seguinte e em `America/Sao_Paulo` ainda é o dia anterior cai no mês civil de Brasília. O teste não depende do fuso da máquina.
3. Administrador e Operador confirmam recebimento com competência, cliente, valor, data civil e recebedor. Visualizador e Sócio não confirmam. O banco recusa os dois, mesmo com pedido direto.
4. Um recebimento menor que `default_monthly_value` é gravado. Dois recebimentos do mesmo cliente na mesma competência são gravados. Não existe chave única que impeça o segundo.
5. A confirmação mostra a divisão igual. Depois de gravar, o recebimento existe como Confirmado e não existe linha de divisão.
6. Marcar Estornado antes do ato conserva o recebimento, não cria outra linha e não cria valor negativo. O ato não divide esse recebimento.
7. O Administrador executa o ato. As parcelas gravadas somam o valor de cada recebimento incluído, diferem no máximo 1 centavo e coincidem com `splitEqually` para os sócios indicados ativos na hora do ato. Não há coluna de percentual.
8. Operador, Visualizador e Sócio não executam o ato. O banco recusa.
9. Depois do ato, trocar os sócios do cliente não altera as parcelas gravadas.
10. Depois do ato, a mesma competência recusa lançamento novo e recusa segundo ato. As parcelas gravadas permanecem. Não surge lançamento compensatório. A marca Estornado cria uma obrigação por outro sócio, no valor da parcela já gravada, devida à conta do recebimento, e não altera essas parcelas. Marcar de novo o mesmo recebimento não cria segunda obrigação.
11. O Operador lê recebedor, Pix, conta, apelido e auditoria como o Administrador. Não grava essas tabelas. O Visualizador não lê recebedor, Pix, conta, apelido nem auditoria.
12. O papel Sócio não recebe linha de competência, recebimento, divisão ou recebedor.
13. Confirmar, marcar Estornado e executar o ato geram auditoria. Com motivo, o motivo fica na trilha. Sem motivo, a ação conclui e a trilha fica sem motivo.
14. Cliente inativo, recebedor inativo e sócio inativo são recusados no lançamento.
15. Só o Administrador grava o dia de vencimento no cliente. A competência mostra esse dia no próprio mês. Operador, Visualizador e Sócio não gravam. Nenhuma tela mostra atraso nem bloqueia lançamento por vencimento.
16. Seeds, testes e exemplos novos usam somente nomes fictícios.
17. `/apuracao`, compensações, dashboard com números, importação, pendências, usuários e parâmetros seguem como antes desta fronteira.
18. Nenhum arquivo deste trabalho aplica migration no banco hospedado. As migrations novas estão só no repositório.
19. Nenhum código em `docs/legado/07-10/` passa a ser importado pelo código ativo.

## 9. Riscos

| Risco | Severidade | Mitigação |
|---|---|---|
| O ato grava divisão imutável. A marca Estornado posterior não desfaz as parcelas: cria o reembolso. Um clique errado na apuração continua sem desfazer dentro do sistema. | Alta | A tela do Administrador mostra o conjunto e as parcelas antes de confirmar. A marca posterior mostra, antes de gravar, quem deve quanto à conta. |
| A prévia e a divisão gravada divergem se os sócios do cliente mudarem no intervalo. | Média | A proposta da seção 5.5 deixa isso explícito. A tela chama a primeira figura de prévia e a segunda de divisão gravada. Se o responsável quiser congelar os sócios na confirmação, recusa esta proposta na aprovação. |
| Tratar a visualização do Operador como se ele também gravasse cadastro ou lesse a trilha sem estar na política de leitura. | Alta | A modelagem abre o `SELECT` do Operador nas tabelas que o Administrador já lê e mantém a escrita em `is_admin()`. O parecer confere `GRANT` e RLS. |
| A parcela gravada no banco divergir de `splitEqually`. | Média | Teste único com o mesmo valor, os mesmos sócios e a mesma chave. O ato recusa gravar se a soma não fechar. |
| O mês civil sair de `now()::date` ou do fuso do servidor, e um pagamento perto da meia-noite cair no mês UTC. | Alta | O corte usa só `America/Sao_Paulo`. O critério 2 é obrigatório. |
| Mostrar atraso, ou empurrar o dia 31 para o fim de fevereiro, sem o responsável ter dito isso. | Média | O critério 15 mostra a data e não calcula atraso. Mês curto continua pendente e não ganha regra escondida. |
| Aplicar a migration nova no Supabase hospedado junto com o código. | Alta | O passo 3 entrega arquivo no repositório. Aplicar no banco hospedado continua pedido explícito, à parte. As atualizações de cadastro que o responsável já deu como aplicadas não são reaplicadas por este plano. |
| Copiar competência ou recebimento do legado, e com eles percentual ou vocabulário antigo. | Alta | A implementação usa `splitEqually` e as tabelas novas. O critério 19 cobre import do legado. |
| A leitura do diagnóstico, que cita em conferência, liquidada e reabertura, ser implementada por engano dentro deste ato. | Alta | O ato só grava parcelas e o instante. Não calcula compensação e não muda o estado para Liquidada. |

Rollback desta fronteira, enquanto a migration não tiver sido aplicada no banco hospedado: reverter o código no repositório, se o responsável pedir, e recriar o banco local de teste. Não há passo de desfazer em produção, porque este plano não publica e não aplica migration hospedada.

## 10. Handoffs

### `modelagem-dados`

Acionar no passo 1, somente com este arquivo aprovado. Ler as seções 4, 5 e 6 e a lista de propostas. Entregar o modelo persistido, as funções, o RLS e a imutabilidade. Persistir o reembolso da seção 5.4.1 sem reescrever a parcela e sem tabela de liquidação. O dia de vencimento fica no cliente e só o Administrador grava. Não inventar atraso nem a regra do mês curto. Não promover a forma do centavo a decisão oficial: deixá-la como proposta. Não aplicar migration. Não criar o módulo geral de compensação, nem liquidação, percentual ou organização.

### `design-ui-ux`

Acionar no passo 2, com a modelagem escrita. Desenhar o fluxo da seção 5 para os papéis da seção 6, inclusive prévia, marca, ato, vazio, erro e rótulos. Não desenhar dashboard com números, compensação, liquidação, importação, OCR, usuários nem a visão do sócio. Não implementar código de produção.

### `desenvolvedor`

Acionar no passo 3, com modelagem, fluxo e aprovação deste arquivo. Implementar dentro desse desenho, com testes e migrations no repositório, dados fictícios. Não aplicar migration hospedada, não publicar, não ampliar o escopo e não aprovar a própria entrega. Não copiar o legado.

### `seguranca`

Acionar no passo 4, sobre o código já escrito. Parecer independente. Não corrigir em silêncio. O foco é papel no banco, a leitura do Operador sem escrita, função privilegiada, trilha, imutabilidade das parcelas e o reembolso do Estornado, que não movimenta dinheiro nem reescreve a divisão.

### `qa`

Acionar no passo 5. Validar a seção 8, sem corrigir o código. Incluir centavos, papéis, inativos, virada de mês, Estornado antes do ato e o reembolso depois do ato. Reprovação volta ao desenvolvedor.

### `relator`

Acionar no passo 6, depois da validação aceita. Relatório curto: pronto, de fora, pendente. Sem transformar proposta ou pendência em RAT.

## 11. Decisões

### DECISÃO OFICIAL

Vigentes. Este plano não as revoga, não as revisa e não cria RAT.

- RAT-D001 — Controle gerencial. O sistema não movimenta dinheiro.
- RAT-D002 — Cliente, recebedor e beneficiário econômico separados.
- RAT-D003 — Apuração e liquidação dentro de uma competência.
- RAT-D006 — A divisão aplicada fica gravada; mudança posterior não reescreve o histórico.
- RAT-D007 — O dinheiro da compensação continua fora do sistema. Esta fronteira só registra a dívida do reembolso. Não confirma o pagamento.
- RAT-D008 — Leitura de comprovante pode sugerir. Fora desta fronteira.
- RAT-D009 — Mudança financeira relevante é auditável.
- RAT-D010 — Empresa única.
- RAT-D011 — Administrador, Operador, Visualizador e login de Sócio. O que o sócio vê continua em aberto no Brain (P-02b).
- RAT-D012 — Legado só como referência.
- RAT-D015 — Sempre 1/n entre os sócios indicados. Sem percentual armazenado. RAT-D004 revogada. RAT-D005 revisada.
- RAT-D017 — Parte chama-se Sócio. Cliente e Recebedor permanecem.
- RAT-D019 — Dados de teste fictícios.
- RAT-D020 — Uso interno, com o básico de segurança.
- RAT-D021 — Motivo opcional; a auditoria é obrigatória.
- RAT-D023 — Recebedor sempre de um sócio.
- RAT-D025 — Cliente ativo com sócio; mensalidade maior que zero; troca de sócios a partir da alteração.
- RAT-D026 — Limites de cadastro conferidos no banco.

RAT-D018 (banco em São Paulo) e RAT-D022 (aplicação no Render, Virginia, publicação manual) seguem vigentes e não são reabertas. Este plano não publica.

### RESPOSTA DO RESPONSÁVEL

Registradas em 16/12/2026. Mandam neste plano. Ainda não estão no Brain e não são RAT.

- P-09 — Recebimento pode ser menor que a mensalidade.
- P-10 — O mesmo cliente pode ter mais de uma mensalidade na mesma competência.
- P-11 — Estorno do dinheiro fora do sistema. No sistema, marca Estornado, só registro. Sem lançamento compensatório.
- Estornado com divisão já gravada — a conta que fez o estorno é reembolsada pelos outros sócios no valor da parcela já gravada de cada um. A divisão não é reescrita.
- P-12 — A competência tem data de vencimento por cliente. O Administrador cadastra o dia de cada cliente.
- P-17 — Não determinante. Nenhuma forma de guardar o centavo foi escolhida.
- P-19 — Horário de Brasília, `America/Sao_Paulo`. O mês civil de Brasília corta recebimento, vencimento e o horizonte.
- P-21 — O Administrador muda o estado. Ninguém abre competência à mão. As competências permanecem abertas por 2 anos à frente.
- M-01 — Prévia na confirmação, sem gravar o histórico. A divisão igual é gravada na apuração, para o que entrou desde a apuração anterior, e esse ato marca quando a divisão pode ser liquidada depois.
- Quem lança — Administrador e Operador. Visualizador não lança.
- Operador visualiza tudo — o mesmo conjunto que o Administrador visualiza, inclusive recebedor, Pix, conta, apelido e auditoria. Não grava cadastro, não muda papel e não apura.
- Dados — a etapa segue só com dados fictícios.
- Banco — as atualizações dos cadastros já foram aplicadas no Supabase, segundo o responsável. Este plano não manda aplicá-las de novo e não manda aplicar as migrations novas no banco hospedado.

### PROPOSTA

Valem para implementar se este arquivo for aprovado. Nenhuma linha abaixo é RAT.

- Horizonte: mês civil corrente em `America/Sao_Paulo` até o mesmo mês dois anos à frente, inclusive, garantido por função idempotente. Mês passado não é criado por essa função.
- Estado desta fronteira: a competência nasce aberta e, no ato do Administrador, passa a ter a divisão gravada e deixa de aceitar lançamento. Sem estado Liquidada operável e sem em conferência operável.
- Recebimento com data civil `date`. O mês da data é o mês da competência. Valor maior que zero, em `numeric(14,2)`, transportado como texto. Sem teto pela mensalidade.
- Seletor: cliente ativo; recebedor ativo de sócio ativo. Inativo é recusado.
- Prévia com `splitEqually` sobre as indicações ativas daquele instante, sem persistir. Consulta posterior, antes do ato, recalcula e rotula como prévia.
- O ato divide pelas indicações ativas na hora do ato. Divergência em relação à prévia, se os sócios mudarem no intervalo, fica explícita. Depois de gravado, não se reescreve.
- Chave de desempate do ato: identificador do recebimento.
- Centavo restante: não há coluna de ajuste. O centavo fica dentro das parcelas produzidas por `splitEqually` (soma exata, diferença máxima de 1 centavo). É proposta de guarda para a modelagem, não forma oficial.
- A alocação da RAT-D006 guarda sócio e valor em dinheiro. Sem coluna de percentual.
- Um instante na competência registra quando a divisão passa a poder ser liquidada depois.
- Marca Estornado: Administrador e Operador, antes e depois do ato. Antes, o recebimento fica de fora da divisão. Depois, surgem as obrigações da seção 5.4.1. O recebimento continua na lista.
- Leitura do Operador igual à do Administrador nas tabelas de cadastro, recebedor, identificador, apelido e auditoria. Escrita dessas tabelas só do Administrador. Visualizador não recebe essa leitura.
- Visualizador lê competência, recebimento e divisão gravada, e não lança, não marca e não apura.
- O ato fica na tela de competência. `/apuracao` continua placeholder.
- O cálculo gravado é feito no banco e conferido contra `splitEqually`.
- Migrations novas só no repositório.

Continua proposta alheia, e este plano não a adota: lançamento compensatório; campo oficial de ajuste do centavo; minimização de compensações; percentual configurável; voltar a hospedagem para a Vercel; segundo fator de login.

### DECISÃO PENDENTE

Bloqueiam um trecho. O plano não escolhe o desfecho.

- **Depois do vencimento, e mês que não tem o dia.** O Administrador cadastra o dia no cliente e a competência mostra a data. Não foi dito o efeito de a data passar, nem o que fazer com dia 29, 30 ou 31 num mês curto. Não bloqueia lançamento nem apuração. O plano não mostra atraso e não escolhe o último dia do mês.

Seguem pendentes no Brain ou no diagnóstico e não bloqueiam este fluxo, desde que o limite já combinado continue:

- P-02b — o que o sócio vê. O Sócio segue sem dado.
- P-05c2, P-20, P-26 — dado real, homologação, base legal e transferência internacional.
- P-24 — tela de usuários.
- P-25 — e-mail publicado de convite e recuperação.
- P-16 — leitura automática do comprovante.
- P-15 — política definitiva do arquivo.
- P-18 — governança longa da auditoria.
- P-22 — critério de compensação e liquidação parcial. Fora desta fronteira.
- U-C11 — troca de sócio em lote.
- Condições de em conferência, liquidação e reabertura além da frase do P-21. Ficam fora desta fronteira; o texto de `09` não é implementado aqui.
- Histórico do Git — exemplos antigos já publicados. Não se reescreve por este plano.

P-14 não é pendência de trabalho. A decisão de uso interno prevalece.

---

Este documento é proposta de execução. Não é autorização de implementação.
