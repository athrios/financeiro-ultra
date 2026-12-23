# Relatório da entrega

Fronteira de competência, recebimento e divisão gravada.
Atualizado em 23/12/2026 após revalidação de segurança, QA e teste em tela.
Não é decisão oficial e não autoriza uso no banco hospedado.

---

## O que foi feito

- O sistema passa a ter os meses já abertos: do mês civil corrente, no fuso de Brasília, até o mesmo mês dois anos à frente. Não há botão de abrir mês.
- Administrador e Operador lançam recebimento à mão. A tela mostra uma prévia da divisão igual, recalculada no servidor, com o rótulo **Prévia**. Confirmar grava o recebimento. As parcelas da prévia só ficam gravadas quando o Administrador grava a divisão.
- Só o Administrador **grava a divisão**, depois de ver o conjunto. Em seguida a competência fica com **Divisão gravada**: não aceita lançamento novo nem um segundo ato. As parcelas permanecem mesmo se os sócios do cliente mudarem depois.
- A divisão é igual entre os sócios indicados. A soma fecha o recebimento. O centavo que sobra fica numa das parcelas.
- Administrador e Operador marcam **Estornado**. Antes da divisão, o recebimento fica de fora do ato. Depois, o sistema cria a obrigação de reembolso no valor da parcela já gravada e não mexe nessa parcela. Marcar de novo não cria outra obrigação.
- O Administrador informa o dia de vencimento do cliente. Quando o dia não cabe no mês, a data fica em branco e o dia informado permanece. Não há aviso de atraso e o lançamento não é bloqueado por isso.
- **Novo (após 16/12/2026):** o quadro de vencimentos da competência agora mostra o **status do pagamento** de cada cliente naquele mês: **Pendente** (nenhum recebimento confirmado), **Parcial** (soma confirmada menor que a mensalidade atual) ou **Liquidado** (soma igual ou acima). Estornado não entra na soma. O rótulo não é gravado em banco.
- **Novo (após 16/12/2026):** o botão **Confirmar recebimento** do modal passou a gravar o recebimento. Antes, o clique no modal não concluía. O responsável pelo produto testou e validou esse passo na tela local em 23/12/2026. A prévia da divisão continua sem gravar parcela nesse ato.
- **Correção técnica (após 16/12/2026):** uma correção foi aplicada no Postgres local para que a confirmação concluísse sem erro. A alteração envolve apenas o banco local. O banco hospedado não foi migrado.
- O Operador passou a consultar recebedor, identificador, apelido e auditoria. Continua sem gravar cadastro, dia de vencimento ou divisão. Visualizador não ganha essa consulta. O papel Sócio continua sem dado de negócio.
- Apuração, compensações, painel com números, importação, usuários e parâmetros ficaram como estavam.

---

## O que muda no sistema

- O quadro de vencimentos agora mostra se cada cliente está Pendente, Parcial ou Liquidado no mês. O cálculo usa a mensalidade atual do cliente; se ela mudar, o rótulo de meses anteriores também muda.
- O fluxo de confirmação de recebimento está completo na tela: o botão Confirmar grava de verdade.
- Administrador e Operador lançam e estornam. Só o Administrador fecha o mês ao gravar a divisão e só ele cadastra o dia de vencimento.
- Depois de gravar a divisão, um estorno não apaga o que foi dividido: registra quem deve devolver o valor da parcela à conta do recebimento. Não há ação de pagar.
- No mês já fechado, a frase "Esta competência já não aceita lançamento." aparece e o formulário daquele mês não abre. O botão de lançar some, em vez de ficar visível e desabilitado — isso é ressalva de QA ainda aberta (ver Pendências).
- Visualizador consulta competência e recebimento, sem lançar, sem estornar e sem ver o nome do recebedor. Sócio continua na tela de sem escopo.

---

## Banco de dados

Há **três migrations** desta fronteira no diretório de trabalho. Elas ainda não estão no histórico do Git:

- A de competências cria as tabelas e regras de competências, recebimentos, parcelas e obrigações de reembolso.
- A de leitura do Operador amplia o que esse papel consulta.
- A de 23/12/2026 corrige as conferências automáticas do banco para a confirmação concluir com o papel autenticado.

As três foram aplicadas **somente no Postgres local**. O banco hospedado não foi migrado. Nada foi publicado. Antes de publicar, as três precisam seguir juntas e nesta ordem.

---

## Validações

### QA — 23/12/2026: **APROVADO COM RESSALVAS**

A conferência em tela que o relatório de 16/12 pedia foi realizada pelo responsável em 23/12/2026:
- Ateliê Norte Ltda com R$ 100,00 confirmado apareceu como **Parcial** (mensalidade do cliente é superior a R$ 100,00). ✓
- Academia do Morro Exemplo apareceu como **Pendente**. ✓
- Confirmação de R$ 100,00 de Ateliê Norte Ltda abriu a ficha com aviso "confirmado" e lista mostrou "Confirmado". ✓

Resultados dos testes automatizados nesta revalidação:
- Testes do cálculo de status (Pendente/Parcial/Liquidado): **5 de 5 passaram**.
- A suíte completa da aplicação e a checagem de tipos não foram reexecutadas em 23/12/2026. Em 16/12/2026, a checagem de tipos passou e os testes da aplicação passaram: 52 arquivos, 945 testes.
- Testes de banco (pgTAP local): **não reexecutados** no banco local populado nesta rodada. A suíte de banco espera um banco vazio; com os dados do ambiente atual, ela falharia por contagem, não por defeito no código. Em 16/12/2026, com banco limpo, a suíte passou: 13 arquivos, 1323 testes. O teste novo da conferência da confirmação entrou depois disso e não fez parte daquela passagem.

Nenhum bug novo. QA-02 permanece (ver Pendências).

### Segurança — 23/12/2026: **SEM ACHADO ALTO OU CRÍTICO — NÃO BLOQUEIA RELEASE**

O delta não abre nenhum caminho novo de escrita ou leitura indevida para nenhum papel. O achado baixo SEG-CR-01 (aberto desde 16/12) não foi agravado. Foram registrados três itens novos:

- **SEG-RV-01 (baixo):** o teste automático só prova a conferência da confirmação de recebimento; a conferência da gravação da divisão e a do estorno com parcela ainda não são forçadas da mesma forma no pgTAP. Uma mudança futura nessas funções poderia passar na suíte sem ser detectada.
- **SEG-RV-02 (informativo):** o status usa a mensalidade atual. Mudar a mensalidade muda o rótulo de meses anteriores. O rótulo não é gravado e não alimenta divisão nem liquidação.
- **SEG-RV-03 (informativo):** as migrations desta fronteira precisam seguir juntas e na ordem antes de publicar.

O parecer não aprova a feature para uso real e não autoriza migrar o banco hospedado.

### Build e testes

Em 23/12/2026 o QA reexecutou só os 5 testes do status, e os 5 passaram. A suíte completa da aplicação, a checagem de tipos e os testes de banco com banco limpo são os de 16/12/2026. O navegador foi exercido pelo responsável em 23/12/2026.

---

## Pendências

- Aplicar as migrations no banco hospedado e publicar. Continua dependendo de **autorização explícita** do responsável. Este relatório não autoriza.
- **QA-02 (baixo):** no mês fechado, o botão de lançamento some em vez de ficar visível e desabilitado com o motivo ao lado. O lançamento daquele mês continua impedido; é uma questão de clareza visual. O responsável precisa decidir se quer corrigir antes de publicar.
- **SEG-CR-01 (baixo):** endurecimento na trava de banco que impede alterar a marca de divisão gravada fora do ato do Administrador. Sem risco com os papéis atuais; seria uma proteção para mudanças futuras.
- **SEG-RV-01 (baixo):** ampliar a cobertura automática das conferências de banco para gravação de divisão e estorno com parcela, como recomendado pelo agente de segurança.

---

## Riscos/ressalvas

- **Gravar a divisão não desfaz.** Um ato confirmado por engano permanece; o estorno posterior só cria a obrigação de reembolso.
- **Rótulo de status usa a mensalidade do momento.** Mudar a mensalidade de um cliente muda o rótulo de meses já passados. O rótulo não é gravado e não afeta nenhum cálculo financeiro.
- **O banco hospedado ainda não tem esta fronteira.** As três migrations só foram aplicadas no Postgres local e ainda não estão no histórico do Git. Publicar exige aplicá-las no banco hospedado, nesta ordem, com autorização explícita.
- **As funções de conferência do banco agora rodam com privilégio de dono das tabelas.** Isso é necessário e seguro hoje porque só leem dados. Se no futuro alguém acrescentar escrita nessas funções, o impacto será maior do que o esperado — qualquer mudança nelas exige nova revisão de segurança.
- Se outro Administrador mudar os sócios do cliente entre a abertura da tela e a confirmação do ato, vale o conjunto da hora do ato.
- A trilha que o Operador passa a ler inclui Pix, conta, documento e mudança de papel.

---

## Próximo passo recomendado

Não migrar o banco hospedado nem publicar nesta etapa sem autorização explícita do responsável.

Antes de decidir sobre a publicação, avaliar se a ressalva QA-02 (botão que some no mês fechado) precisa de correção e se os achados baixos de segurança (SEG-CR-01 e SEG-RV-01) devem ser resolvidos primeiro. Nenhum deles bloqueia publicação por si só — a decisão é do responsável.

---

## Decisões necessárias do responsável

- **Autorizar, ou não, as migrations no banco hospedado e a publicação.** Nenhum deste relatório autoriza.
- **QA-02:** corrigir o botão no mês fechado antes de publicar ou aceitar o comportamento atual (texto de aviso visível, lançamento impedido, sem botão desabilitado)?
- **SEG-CR-01 e SEG-RV-01:** resolver os dois achados baixos antes de publicar ou registrar a decisão de deixar para depois?
- **DECISÃO PENDENTE:** o que acontece quando a data de vencimento passa, e o que fazer com dia 29, 30 ou 31 em mês curto. O sistema não avisa atraso e deixa a data em branco quando o dia não cabe. Nenhuma resposta foi inventada.
- **DECISÃO PENDENTE (P-02b):** o que o Sócio verá ao fazer login. Nesta entrega ele continua sem dado de negócio.
- **SEG-RV-02:** o rótulo de status (Pendente/Parcial/Liquidado) usa a mensalidade atual. Se precisar refletir a mensalidade da época do recebimento, é uma mudança de regra que depende de decisão do responsável.
