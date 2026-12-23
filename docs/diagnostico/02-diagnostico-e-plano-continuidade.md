# Diagnóstico do sistema

Data: 16/12/2026.  
Fonte única de evidência: `docs/diagnostico/01-estudo-arquitetura.md` (branch `main`, commit `6f48f95`).  
`brain-mensalidades-rateio/11-Decisoes.md` foi lido só para separar decisão oficial de proposta. Nenhuma pendência desse arquivo aparece como respondida.

Este arquivo é uma **proposta de continuidade**. Não autoriza implementação, não cria feature, não aplica atualização de banco e não altera o Brain nem decisão oficial.

Em 16/12/2026 o responsável respondeu o bloqueio do ciclo, inclusive o fuso (P-19): horário de Brasília (`America/Sao_Paulo`). As respostas estão na seção «Respostas do responsável». Elas ainda não são RAT e não foram copiadas para `brain-mensalidades-rateio/11-Decisoes.md`.

## Situação

O Financeiro Ultra registra mensalidades para saber quem pagou, quem recebeu e qual sócio tem direito ao valor. O sistema não movimenta dinheiro. Há uma empresa só. A divisão é sempre em partes iguais entre os sócios indicados no cliente.

O que funciona hoje é o acesso e o cadastro: convite, senha, papéis, sócios, recebedores, clientes, auditoria e o envio de comprovante por uma API, sem tela de importação. Competência (o período em que os recebimentos se fecham), recebimento, divisão gravada do valor, apuração, compensação e liquidação ainda não existem.

Em 16/12/2026 o responsável pelo produto testou as telas já aplicadas e confirmou que estão funcionais. O estudo não reabre essas telas como defeito.

O estudo não viu painel de hospedagem, banco publicado, e-mail de produção nem se a automação do GitHub voltou. Onde isso falta, o texto marca `LACUNA DO ESTUDO`.

## O que está de pé

Capacidades que o estudo classifica como entregues na `main`:

- Entrar, aceitar convite, definir senha, recuperar senha e sair. Quem não tem papel vê que está sem acesso. Quem não tem permissão para uma tela é barrado. O banco repete a checagem e é quem libera ou recusa o dado.
- Papéis Administrador, Operador, Visualizador e Sócio. O Sócio consegue entrar. O sistema não mostra dado de negócio para esse papel.
- Cadastro de sócios (nome, até dois apelidos, sem documento), recebedores ligados a um sócio, e clientes com documento opcional, mensalidade obrigatória e ao menos um sócio quando o cliente está ativo. Inativar substitui apagar. Troca de sócios do cliente vale a partir da alteração e fica registrada.
- Lista de apelidos, só para o Administrador, para reconhecimento futuro.
- Comprovante: envio pela API, arquivo em área privada e link temporário de leitura. A divisão em partes iguais, em centavos, existe como cálculo pronto e ainda não é usada em recebimento, porque recebimento não existe.
- Hospedagem descrita no repositório: aplicação no Render, publicação manual. O estudo não confirmou o serviço no ar.
- Auditoria que não se apaga, com motivo gravado quando alguém informa e sem bloquear a ação se o motivo vier vazio.

Telas cobertas pela confirmação de 16/12/2026: login, recuperação de senha, convite, definir senha, sair e estados de acesso; dashboard vazio; clientes; sócios e recebedores; apelidos; páginas "Em breve" dos módulos ainda não construídos. Essas páginas "Em breve" são a tela prevista da fundação, não um módulo pela metade.

Há confirmação anterior no repositório: em 28/11/2026 o responsável executou o roteiro de 29 passos dos cadastros e respondeu "Teste realizado e aprovado". A última medição automática registrada é dessa rodada e passou. O estudo de 16/12/2026 não rodou os testes de novo. Os testes automáticos não usam navegador; a verificação de tela ficou com o responsável e está feita.

O aviso de console no login e na recuperação de senha aparece só em desenvolvimento. O estudo o deixou fora do defeito funcional.

## O que ainda não existe

Ausente, no sentido do estudo: o produto pede e o código não tem.

- Competência, com os estados descritos no material ativo (aberta, em conferência, apurada, liquidada) e reabertura.
- Lançamento manual de recebimento (competência, cliente, valor, data, recebedor) e a gravação da divisão daquele recebimento entre os sócios.
- Saldo, compensação entre sócios, liquidação e a foto do fechamento.
- Dashboard com totais, saldos ou compensações. A rota existe e está vazia de propósito.
- Leitura automática de comprovante, nota de confiança e fila de pendências. As colunas reservadas nascem sem uso.
- Importação de clientes por planilha.
- Busca por semelhança no banco. O aviso de nome parecido no cadastro, sem bloquear o gravar, já existe.
- Tela de usuários e tela de parâmetros. Convite e papel continuam fora da aplicação.
- O que o sócio pode ver e fazer depois do login.
- Ferramenta para tirar um sócio de muitos clientes de uma vez.
- Data de vigência da composição de sócios. De propósito: a troca vale a partir da alteração.
- Exclusão física de cadastro. De propósito: o cadastro inativa.

Parcial: há peça, e falta o fluxo.

- Comprovante tem API e não tem tela. Duplicidade por hash do arquivo está garantida. Valor, data, cliente, recebedor e identificadores do pagamento não têm recebimento onde serem conferidos.
- A divisão em partes iguais está pronta e não está ligada a tabela.
- A publicação está descrita (`render.yaml`, deploy manual, atualização de banco antes do deploy). Deploy real, região do banco hospedado, SMTP e retorno da automação de migrations: `LACUNA DO ESTUDO`.
- As quatro atualizações de banco dos cadastros estão na `main`. O estudo não achou registro, depois de 28/11/2026, de que tenham sido aplicadas no banco hospedado. A verificação de telas de 16/12/2026 não diz se foi no computador local ou no ambiente publicado. `LACUNA DO ESTUDO`: o schema hospedado não foi visto e não deve ser presumido igual à `main`.

## Riscos que importam agora

Nenhum parecer de segurança ou de QA deixa achado crítico ou alto aberto sobre o código das telas já entregues. Os itens altos abaixo são condição para a próxima capacidade, ou para dado real. Não são regressão das telas verificadas em 16/12/2026.

| Risco | Gravidade | Efeito prático | Evidência no estudo |
|---|---|---|---|
| Regras de recebimento e de competência ainda abertas (P-09, P-10, P-11, P-12, P-21) | Alta para o próximo plano | Um plano escrito agora teria de inventar a regra | Seção 7, R3; seção 8 |
| Momento de gravar a divisão e forma de guardar o centavo que sobra (M-01, P-17) | Alta para gravar a divisão | A foto da divisão e o resto de centavo seriam escolhidos no escuro | Seção 7, R4 |
| Banco hospedado pode estar atrás da `main` | Média | Publicar o código sem as quatro atualizações dos cadastros quebra o cadastro nesse ambiente | Seção 7, R9; relatório dos cadastros em 28/11/2026, sem registro posterior |
| Operador e Visualizador não leem recebedores | Média | Se o lançamento manual for do Operador, ele não tem recebedor para escolher. Abrir essa leitura não está decidido | Seção 7, R6 |
| Documentos atrasados em relação à `main` | Média | O próximo trabalho pode tratar os cadastros como se ainda não estivessem na `main`, ou tratar a hospedagem como se ainda fosse a Vercel. A hospedagem oficial continua no Render | Seção 7, R8 |
| Pix e conta continuam ativos quando o recebedor é inativado | Média | No reconhecimento futuro, um comprovante de conta inativa ainda pode cair no sócio | Seção 7, R5 |
| Escrita nova que não passar pela conferência de limite | Média | Fura os tetos já decididos de apelidos, Pix e contas | Seção 7, R7 |
| Plano gratuito da aplicação, sem homologação separada e sem backup | Alta se entrar dado real | O serviço pode dormir e não há ambiente de ensaio nem cópia de segurança combinados | Seção 7, R1; P-05c2 |
| CPF, Pix, conta e comprovante na auditoria, sem prazo; aplicação na Virgínia e banco decidido em São Paulo | Alta se entrar dado real | Dado pessoal segue para a trilha por extenso, e a transferência internacional não foi avaliada | Seção 7, R2; P-20; P-26 |
| Automação de publicação e de banco | Média | Aplicar atualização no banco publicado segue dependente de ação manual. Se a automação do GitHub já voltou: `LACUNA DO ESTUDO` | Seção 7, R10 |

Resíduos baixos e informativos do estudo (teto provisório do comprovante, aviso de console só em desenvolvimento, repositório público já aceito) não reabrem as telas verificadas e não mudam o próximo passo.

## Decisões em aberto

Cada item abaixo nasceu como `DECISÃO PENDENTE`. Proposta não foi promovida a decisão oficial. O arquivo de decisões lista como pendência oficial: P-02b, P-05c2, P-24, P-25, P-26, P-09, P-10, P-11 e P-12. As demais continuam pendentes no Brain porque o estudo as encontrou em plano ou relatório, sem RAT e sem encerramento.

O responsável respondeu várias delas em 16/12/2026. A resposta está registrada mais abaixo e ainda não entra no Brain. O que segue descreve o que cada código travava antes dessa resposta.

Travam o ciclo de competência e recebimento:

- **P-09** — Trava dizer se um recebimento pode ser menor que a mensalidade.
- **P-10** — Trava dizer se o mesmo cliente pode ter mais de uma mensalidade na mesma competência.
- **P-11** — Trava dizer se existe estorno e, se existir, como corrigir. A sugestão de um lançamento que compense o valor continua proposta.
- **P-12** — Trava dizer se a competência tem data de vencimento por cliente.
- **P-21** — Trava completar quem muda o estado da competência, inclusive a ida para "em conferência" e a reabertura, e quais condições valem além do texto já escrito. Está no plano da fundação; o Brain não a lista e não a transformou em RAT.

Travam o período e a divisão gravada do mesmo ciclo:

- **P-19** — O responsável escolheu, em 16/12/2026, o horário de Brasília (`America/Sao_Paulo`). Ainda não é RAT. A sugestão antiga deixa de ser proposta em aberto.
- **M-01** — Trava o momento de gravar a divisão daquele recebimento: ao confirmar o recebimento ou na apuração. A regra oficial já manda guardar a divisão aplicada em cada recebimento; não escolhe o momento.
- **P-17** — Trava como registrar o centavo que sobra na divisão igual. O cálculo em centavos já existe; a forma de guardar o resto, não.

Orientam a fronteira e não bloqueiam um desenho interno com dados fictícios, se a condição indicada for mantida:

- **P-02b** — Trava o que o sócio vê e faz. O ciclo interno segue se a recusa atual for mantida.
- **P-05c2** — Trava dado real: homologação separada e planos pagos. Não trava desenho com dados fictícios.
- **P-20** — Trava dado real: base legal e prazo de guarda de CPF, dado bancário, comprovante e da auditoria sem redação.
- **P-26** — Trava dado real: a aplicação fica na Virgínia e o banco foi decidido em São Paulo; a transferência internacional segue sem avaliação.
- **P-24** — Trava a tela de usuários. Não trava o recebimento.
- **P-25** — Trava e-mail de convite e de recuperação no ambiente publicado. O fluxo local de teste já existe.
- **P-16** — Trava a leitura automática do comprovante. Não trava o lançamento manual.
- **P-15** — Trava tamanho definitivo, guarda e antivírus do comprovante. A API já entregue usa o teto provisório de 4 MiB.
- **P-18** — Trava prazo de guarda da auditoria e encadeamento da trilha. A leitura pelo administrador já existe, sem tela.
- **P-22** — Trava o critério para reduzir compensações e o que seria liquidar só parte de uma compensação. Não trava um lançamento que ainda não gera compensação.
- **Leitura do Operador** — Em 16/12/2026 o responsável disse que o Operador visualiza tudo. A leitura deixa de ser só o seletor do lançamento. A gravação do cadastro continua com o Administrador. Ainda não está no Brain.
- **U-C11** — Troca de sócio em lote. Não trava o ciclo.
- **Histórico já publicado** — Aceitar ou não exemplos antigos que permaneceram em commits anteriores. O estudo registra que a segurança não recomenda reescrever o histórico. Não trava o ciclo.

P-14 (segundo fator de login) não entra na fila. A decisão de uso interno prevalece sobre essa sugestão.

A dúvida sobre as quatro atualizações dos cadastros no banco hospedado não é regra de negócio. Em 16/12/2026 o responsável afirmou que já foram aplicadas no Supabase. O estudo não conferiu o banco.

# Plano de continuidade

## Objetivo da próxima etapa

Preparar o ciclo de competência e recebimento manual, com a divisão em partes iguais gravada naquele recebimento, que é a fronteira seguinte sustentada pelo estudo, somente depois de fechadas as regras que hoje impediriam desenhar esse ciclo sem inventar negócio.

## Fora desta etapa

- Implementar qualquer parte desse ciclo antes das respostas do primeiro passo e de um plano aprovado pelo responsável.
- Apuração, compensações, liquidação e dashboard com números.
- Leitura automática de comprovante, fila de pendências e importação de clientes por planilha.
- Tela de usuários, tela de parâmetros e o que o sócio passa a ver.
- Troca de sócio em lote.
- Dado real de cliente, Pix, conta ou comprovante.
- Política definitiva de arquivo e prazo longo da auditoria, enquanto o trabalho seguir com dados fictícios.
- Nomear um código de feature. O estudo não batizou a próxima feature, e este plano também não batiza.
- Copiar o código antigo de volta, com percentual configurável ou papéis antigos.
- Tratar a hospedagem como Vercel. O item antigo de "fechar na Vercel" fica como histórico de processo.
- Aplicar atualização no banco hospedado ou publicar o serviço. Isso continua sendo pedido explícito do responsável, à parte.
- Reescrever o histórico do Git.

## Sequência

O passo 1 acontece antes de qualquer implementação. Os passos 5 a 10 só existem depois da aprovação do passo 4. Este arquivo não os dispara.

1. **Fechar o bloqueio do ciclo.** O responsável respondeu, em 16/12/2026, P-09, P-10, P-11, P-12 e P-21. As palavras dele estão na seção «Respostas do responsável». Quem atuou: responsável pelo produto.

2. **Fechar período, foto da divisão e quem lança.** M-01, P-17, quem lança e o P-19 foram respondidos em 16/12/2026. O relógio da competência é o horário de Brasília (`America/Sao_Paulo`). Quem atuou: responsável pelo produto. O passo 3 pode começar. Em seguida o responsável disse o efeito do Estornado quando a divisão já foi gravada: a conta que devolveu o dinheiro é reembolsada pelos outros sócios na proporção da divisão já gravada.

3. **Plano de execução da fronteira.** O plano descreve só competência, recebimento manual e a gravação da divisão em partes iguais daquele recebimento. Carrega, sem redescobrir: recebedor inativo não desliga Pix nem conta; reconhecimento futuro só com recebedor e sócio ativos; limite de cadastro conferido no banco; troca de sócios não reescreve recebimento já gravado; cliente ativo continua com sócio; mensalidade do cliente não cria recebimento; papel Sócio continua sem dado; reutilizar o cálculo em centavos, a auditoria, os papéis e a API de arquivo; não copiar o legado. Resultado verificável: um plano que o responsável possa aprovar ou recusar, com critério de aceite e com o que ficou de fora. Quem atua: `engenheiro-software`.

4. **Aprovar ou recusar esse plano.** Resultado verificável: aprovação explícita do responsável, ou pedido de ajuste. Sem aprovação, a etapa para. Quem atua: responsável pelo produto.

5. **Modelo dos dados novos.** Só competência, recebimento e a divisão gravada do recebimento, dentro das respostas e das decisões oficiais. Sem percentual configurável e sem tabela inventada além do que o plano aprovado pedir. Resultado verificável: modelagem que o plano aprovado comporta. Quem atua: `modelagem-dados`.

6. **Fluxo das telas que hoje dizem "Em breve".** Competências e recebimentos, no menu que já existe, para os papéis que o passo 2 permitir. O papel Sócio permanece sem dado de negócio. Resultado verificável: fluxo desenhado, ainda sem código de produção. Quem atua: `design-ui-ux`.

7. **Implementação do plano aprovado.** Código, testes e atualizações de banco preparadas no repositório, com dados fictícios. Não aplica nada no banco hospedado e não publica. O desenvolvedor não aprova a própria entrega. Resultado verificável: a fronteira aprovada funciona no ambiente local de teste, com a suíte nova cobrindo a regra que o plano fixou. Quem atua: `desenvolvedor`.

8. **Parecer de segurança**, independente, sobre acesso, auditoria, comprovante se for estendido, e dado financeiro. Não corrige o código. Resultado verificável: parecer com achados classificados. Quem atua: `seguranca`.

9. **Validação**, independente, pelos critérios do plano aprovado, incluindo cálculo em centavos, papéis e o que acontece com cliente ou sócio inativo. Não corrige o que avalia. Reprovação, ou risco alto ou crítico de segurança, volta ao `desenvolvedor` e pede nova validação. Resultado verificável: veredito escrito. Quem atua: `qa`.

10. **Relatório curto** para o responsável, depois da validação aceita. Resultado verificável: o que ficou pronto, o que ficou de fora e o que ainda depende de decisão. Quem atua: `relator`.

## Critério para seguir

A etapa começa pela decisão, não pelo código. Para esse começo, permanece verdadeiro:

- As telas já aplicadas seguem funcionais pela confirmação do responsável em 16/12/2026.
- As decisões oficiais vigentes continuam valendo, inclusive partes iguais, vocabulário Sócio, sistema que não movimenta dinheiro, uso interno e hospedagem no Render.
- Exemplos, seeds e testes usam somente nomes fictícios.
- O papel Sócio continua sem ver dado de negócio.
- O responsável afirmou em 16/12/2026 que as atualizações de banco dos cadastros já foram aplicadas no Supabase. O estudo não conferiu o banco. O restante do schema publicado não entra como verificado.
- Documentos atrasados não guiam o trabalho: o README que ainda fala em módulos de negócio inexistentes e em contagem antiga de testes de banco; o relatório dos cadastros que ainda descreve a `main` anterior ao merge; textos que ainda pedem Vercel.

Implementar só permanece possível se o plano do passo 3 tiver aprovação explícita. P-09, P-10, P-11, P-12, P-21, P-19, M-01, P-17, quem lança e o limite de dados fictícios já estão na seção «Respostas do responsável».

## Respostas do responsável (16/12/2026)

O responsável respondeu neste dia, por escrito. Nenhuma linha desta seção foi completada por agente. Isto não é RAT e não altera o Brain.

- **P-09.** Sim. Recebimento pode ser menor que a mensalidade.
- **P-10.** Sim. O mesmo cliente pode ter mais de uma mensalidade na mesma competência.
- **P-11.** Sim. O estorno do dinheiro acontece fora do sistema. No sistema, o usuário marca o recebimento como Estornado, só para registro. A proposta de lançamento compensatório não foi adotada.
- **Estornado com divisão já gravada.** A conta que fez o estorno é reembolsada pelos outros sócios proporcionalmente. Resposta do responsável no mesmo dia, depois do plano de execução. Ainda não é RAT.
- **P-12.** Sim. A competência tem data de vencimento por cliente. O dia de cada cliente é cadastrado pelo Administrador.
- **P-19.** Horário de Brasília (`America/Sao_Paulo`). Um pagamento perto da meia-noite cai no mês civil de Brasília, não no mês do relógio UTC. O mesmo relógio corta o vencimento do cliente e os 2 anos de competências abertas.
- **P-21.** O Administrador muda o estado da competência. A competência não precisa ser aberta por uma pessoa: as competências permanecem abertas por 2 anos à frente.
- **M-01.** Na confirmação do recebimento há uma prévia. A apuração é a prova real e é ela que determina o momento em que a divisão deve ser liquidada. A divisão acontece entre apurações.
- **P-17.** Não determinante. O centavo restante não trava a continuidade. Nenhuma forma de guardá-lo foi escolhida.
- **Quem lança.** Administrador e Operador.
- **Operador visualiza.** O Operador pode visualizar tudo o que o Administrador visualiza. Resposta do responsável em 16/12/2026, depois da descrição dos papéis. Ainda não é RAT. O código de hoje ainda esconde recebedor, Pix, conta, apelido e auditoria do Operador.
- **Dados.** A próxima etapa segue só com dados fictícios.
- **Banco.** As atualizações dos cadastros foram aplicadas no Supabase. Afirmação do responsável. O estudo não abriu o banco.

Leitura usada daqui para a frente, para o responsável corrigir se estiver torta:

- A prévia da confirmação mostra a divisão igual e não grava o histórico.
- A divisão igual fica gravada na apuração, para o que entrou desde a apuração anterior. Depois de gravada, a RAT-D006 continua impedindo reescrever esse histórico.
- A marca Estornado não gera lançamento contrário e não reescreve a divisão já gravada.
- Quando a divisão já foi gravada, cada outro sócio deve à conta do recebimento o valor da parcela que já era dele. O sócio dono dessa conta não é reembolsado da própria parcela. O dinheiro desse reembolso continua fora do sistema.
- O Operador visualiza o mesmo conjunto do Administrador: cadastros, recebedores, Pix, conta, apelidos, comprovantes e auditoria. Não grava cadastro, não muda papel e não apura. O Visualizador não entra nessa resposta.
- O dia de vencimento fica no cliente e só o Administrador o cadastra. A competência mostra esse dia no próprio mês. O plano não calcula atraso.
- Os próximos 2 anos de competência já nascem abertos. O Administrador é quem passa a competência a em conferência, apurada ou liquidada, e quem reabre.

## O que precisa de você

O P-19 foi respondido: horário de Brasília (`America/Sao_Paulo`).

O efeito do Estornado depois da divisão gravada também foi respondido: reembolso proporcional dos outros sócios à conta que devolveu o dinheiro.

O Administrador cadastra o dia de vencimento de cada cliente. O que a tela faz quando essa data passa, e o que vale num mês que não tem esse dia, continuam sem resposta. O plano não inventa atraso nem empurra o dia para o fim do mês.

Não precisam de resposta para o plano começar, desde que o combinado da seção anterior permaneça: P-02b, P-24, P-25, P-16, P-15, P-18, P-22, U-C11 e o histórico do Git.

## DECISÃO OFICIAL

Herdadas do estudo e do arquivo de decisões. Vigentes. Este plano não as revoga, não as revisa e não cria RAT nova. Entram aqui as que orientam a continuidade.

- **RAT-D001** — O sistema faz o controle gerencial depois do recebimento e não movimenta dinheiro.
- **RAT-D002** — Cliente, recebedor e sócio permanecem separados.
- **RAT-D003** — Apuração e liquidação acontecem dentro de uma competência. O módulo ainda não existe.
- **RAT-D006** — Cada recebimento guarda o percentual efetivamente aplicado, e mudança posterior não reescreve o histórico. Com a RAT-D015, esse efetivo é a parte igual entre os sócios indicados naquele recebimento. A resposta de 16/12/2026 coloca a gravação na apuração. Isso ainda não é RAT.
- **RAT-D007** — Compensação é feita fora do sistema; o administrador confirma. Fica fora desta etapa.
- **RAT-D008** — Leitura de comprovante pode sugerir; ambiguidade exige revisão humana. Ainda não foi construída e fica fora desta etapa.
- **RAT-D009** — Mudança financeira relevante fica na auditoria.
- **RAT-D010** — Empresa única, sem identificador de organização.
- **RAT-D011** — Papéis Administrador, Operador, Visualizador e login de sócio. O que o sócio vê continua na P-02b. Em dúvida, negar.
- **RAT-D012** — O código antigo fica só como referência. Nada se apaga sem aprovação.
- **RAT-D015** — Divisão sempre em partes iguais entre os sócios indicados no cliente. Não há percentual guardado nem divisão diferente por cliente. **RAT-D004** (percentual padrão por sócio) está revogada. **RAT-D005** foi revisada: o cliente continua escolhendo os sócios; a normalização proporcional deixou de ser a regra.
- **RAT-D017** — Parte chama-se Sócio. Cliente e Recebedor permanecem.
- **RAT-D018** — Banco em São Paulo. O projeto hospedado não foi conferido no estudo. `LACUNA DO ESTUDO` quanto ao fato de a região publicada coincidir com a decisão.
- **RAT-D019** — Seeds, testes e exemplos só com nomes fictícios.
- **RAT-D020** — Uso interno: convite, papéis no banco, auditoria, comprovante privado, segredo fora do código. Sem camada extra de segurança até nova decisão.
- **RAT-D021** — Motivo opcional; a auditoria em si é obrigatória.
- **RAT-D022** — Aplicação no Render, região Virginia, publicação manual. **RAT-D016** foi revisada só na hospedagem: a stack e o Supabase continuam. Quem vale para hospedagem é a RAT-D022.
- **RAT-D023** — Todo recebedor pertence a um sócio.
- **RAT-D025** — Troca de sócios vale a partir da alteração; cliente ativo tem sócio; mensalidade maior que zero.
- **RAT-D026** — Limites de apelidos, variações, Pix e contas, contando só itens ativos.

As demais decisões oficiais que o estudo lista como vigentes e já cumpridas no cadastro (nome do produto, repositório, documento do cliente) continuam de pé. Este plano não as reabre.

## PROPOSTA

Deste plano, ou já classificada como proposta no estudo. Nenhuma linha desta seção é decisão oficial.

- A fronteira seguinte é competência e recebimento manual, com a divisão em partes iguais gravada nesse recebimento. O rascunho de roadmap coincide com essa leitura e não a decide.
- A sequência de agentes acima, com parada obrigatória na aprovação do responsável antes de modelar, desenhar ou implementar.
- Manter a recusa atual do papel Sócio enquanto a P-02b estiver aberta.
- Permanecer em dados fictícios enquanto P-05c2, P-20 e P-26 estiverem abertas. O responsável confirmou esse limite em 16/12/2026.
- Tratar como aplicado no Supabase somente o que o responsável afirmou: as atualizações dos cadastros. O restante do banco publicado não foi conferido.
- Não nomear feature neste arquivo.
- Continuam proposta, e este plano não as adota: lançamento compensatório como forma de estorno; campo de ajuste para o centavo (P-17); minimização das compensações (P-22); modelo antigo com percentual; volta da hospedagem para a Vercel; segundo fator de login (P-14). O fuso `America/Sao_Paulo` deixou de ser proposta: o responsável o escolheu em 16/12/2026. Ainda não é RAT.

## DECISÃO PENDENTE

Respondidas pelo responsável em 16/12/2026 e ainda fora do Brain: P-09, P-10, P-11, P-12, P-19, P-21, M-01, quem lança e o limite de dados fictícios. P-17 deixou de travar, sem forma escolhida para o centavo. P-19 ficou no horário de Brasília (`America/Sao_Paulo`).

Continuam pendentes:

- **Depois do vencimento** — O Administrador cadastra o dia. Não foi dito o que acontece quando a data passa, nem como fica o dia 29, 30 ou 31 num mês curto. Não trava o lançamento.
- **Leitura do Operador** — Respondida: visualiza tudo o que o Administrador visualiza. A gravação não entra nessa frase. Ainda fora do Brain.
- **P-02b** — Trava a visão do sócio. Não trava o ciclo interno se a recusa atual continuar.
- **P-05c2, P-20, P-26** — Travam dado real. Não travam desenho com dados fictícios.
- **P-24** — Trava a tela de usuários.
- **P-25** — Trava o e-mail publicado de convite e recuperação.
- **P-16** — Trava a leitura automática do comprovante.
- **P-15** — Trava a política definitiva do arquivo.
- **P-18** — Trava a governança longa da auditoria.
- **P-22** — Trava apuração e compensações. Não trava o lançamento manual.
- **U-C11** — Troca de sócio em lote. Não trava o ciclo.
- **Histórico do Git** — Reescrever ou não os exemplos antigos já publicados. Não trava o ciclo. O estudo não recomenda reescrever.

P-14 não é pendência de trabalho.

Este documento é proposta de continuidade. Não é autorização de implementação.
