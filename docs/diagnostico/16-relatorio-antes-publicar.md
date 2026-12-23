# Relatório da entrega

Quatro mudanças antes de publicar: status da época, atraso, mês curto e leitura do Sócio.
23/12/2026. Somente o ambiente local.
Não é decisão oficial. As respostas do responsável de 23/12/2026 não são RAT.
Este relatório não aprova a entrega para uso real, não autoriza migration no banco hospedado e não autoriza publicação.

---

## O que foi feito

O responsável pediu as quatro mudanças só no ambiente local, antes de migrar e publicar. Elas foram implementadas, revisadas pela segurança e conferidas pelo QA nesse recorte.

- O status do vencimento (Pendente, Parcial, Liquidado) passou a comparar o recebido com a **mensalidade da época** daquele mês, não com a mensalidade atual.
- O quadro de vencimentos passou a mostrar o selo **Atrasado** quando a data já passou e o mês ainda não está Liquidado. O lançamento continua liberado.
- Quando o dia cadastrado não cabe no mês, a data passou a ser o **último dia** daquele mês.
- O Sócio passou a **ler o mesmo que o Visualizador**, só leitura.
- O botão Lançar recebimento no mês com divisão gravada permanece oculto, como o responsável pediu.
- Os dados locais foram preservados. O banco hospedado não foi migrado. Nada foi publicado.

Regras usadas nestas mudanças (respostas do responsável; não são RAT):

- Vale a mensalidade do dia 1º. Mudança depois do dia 1º vale no mês seguinte. Mudança no próprio dia 1º já vale.
- Cliente criado depois do dia 1º acompanha a mensalidade atual até o mês acabar.
- Meses sem histórico usaram a mensalidade atual na implantação. Valores antigos não foram reconstruídos pela auditoria.
- O atraso aparece a partir do dia seguinte ao vencimento. Cliente inativo não mostra atraso.
- Sócio com cadastro inativo continua lendo o mesmo que o Visualizador, só leitura.

---

## O que muda no sistema

- No quadro de vencimentos, Pendente, Parcial e Liquidado passam a usar a mensalidade daquele mês. Mudar a mensalidade depois não reescreve o rótulo de meses já fechados pela regra do dia 1º. O status continua calculado na hora; não é gravado e não altera recebimento, divisão nem valor.
- Cliente Pendente ou Parcial, com data de vencimento já passada, aparece com **Atrasado** ao lado do status. No próprio dia ainda não aparece. Liquidado não aparece. Cliente inativo não aparece atrasado. Administrador e Operador continuam podendo lançar mesmo com atraso. Não há multa, juros nem bloqueio.
- Dia 30 em fevereiro, por exemplo, passa a mostrar 28/02 (ou 29/02 em ano bissexto). A coluna Dia e o cadastro do cliente continuam com o dia gravado (1 a 31). O formulário de lançamento mostra a mesma data ajustada. O atraso usa essa data.
- O Sócio entra no sistema com o mesmo menu e as mesmas telas de consulta do Visualizador. Vê competências, recebimentos, clientes (com documento completo) e comprovantes. Não lança, não estorna, não grava divisão, não cadastra e não vê o nome do recebedor. Isso inclui comprovante e documento do cliente, porque é o que o Visualizador já lê.
- Sócio com cadastro inativo, se o login continuar ativo, continua com essa mesma leitura, só leitura.
- No mês com divisão gravada, o botão Lançar recebimento continua oculto. A frase "Esta competência já não aceita lançamento." permanece para quem opera.
- Visualizador, Operador e Administrador não ganham escrita nova. O Visualizador não ganha tela nova.

---

## Banco de dados

**Houve alteração**, só no Postgres local.

O sistema passou a guardar o histórico da mensalidade de cada cliente, para o status usar o valor da época. Na implantação, cada cliente que já existia recebeu o valor atual, sem reconstruir o passado pela auditoria. A leitura do Sócio foi igualada à do Visualizador. Nenhuma escrita nova foi aberta para o Sócio.

Três alterações de banco foram aplicadas somente no ambiente local. O banco hospedado **não** foi migrado. Os dados locais permaneceram.

---

## Validações

- **QA:** **APROVADO COM RESSALVAS.** Nenhum bug novo. As ressalvas são de cobertura, não de defeito encontrado: a tela do Sócio não foi aberta nesta passagem; não havia mês com divisão gravada para ver na tela; o único cliente inativo não tem dia de vencimento; a suíte de banco completa não rodou em banco limpo.
- **Segurança:** sem achado alto ou crítico. **BLOQUEIA RELEASE: NÃO.** O parecer não autoriza migration hospedada nem publicação. Há um achado baixo (SEG-AP-01: falta prova automática de alguns papéis no banco) e três informativos (SEG-AP-02 a SEG-AP-04). SEG-CR-01 e SEG-RV-01 continuam para depois da publicação; esta entrega não os agrava.
- **Build/testes:** a checagem de tipos passou. Os testes da aplicação passaram (53 arquivos, 960 testes). No banco local populado, o catálogo e o histórico da mensalidade passaram (38 + 8 testes). A suíte de banco completa **não** rodou neste banco, de propósito, porque alguns arquivos esperam banco vazio.

Este relatório não transforma o QA com ressalvas nem o parecer de segurança em aprovação para uso real.

---

## Pendências

- Conferência na tela pelo responsável, inclusive a tela do Sócio, o mês com divisão gravada e o cliente inativo com dia vencido.
- Suíte de banco completa em ambiente limpo.
- Prova automática que a segurança pediu em SEG-AP-01 (leitura e recusa de alguns papéis no banco).
- SEG-CR-01 e SEG-RV-01, combinados para depois da publicação.
- Migration no banco hospedado e publicação: continuam sem execução. Dependem de nova confirmação do responsável.

---

## Riscos/ressalvas

- Igualar o Sócio ao Visualizador inclui comprovante e documento completo do cliente. Foi a leitura pedida.
- A tela do Sócio não foi reaberta nesta passagem de QA. O que se sabe vem do banco, do código e dos testes automáticos.
- O mês com divisão gravada e o cliente inativo com dia vencido não puderam ser vistos na tela deste banco, para não alterar os dados locais.
- Se a leitura da mensalidade da época falhar para um cliente, o quadro pode voltar a comparar com a mensalidade atual. Isso muda só o rótulo. SEG-AP-02, informativo.
- O banco hospedado ainda não tem estas mudanças. Publicar o código novo sem migrar o banco, ou o contrário, deixa o sistema inconsistente. As alterações de banco precisam ir juntas e na ordem, e só depois de nova confirmação.
- SEG-CR-01 e SEG-RV-01 continuam abertos, sem agravamento.

---

## Próximo passo recomendado

O responsável confere as telas no ambiente local e pede a suíte de banco em ambiente limpo. Só depois disso ele confirma de novo se autoriza migrar o banco hospedado e publicar.

A autorização anterior valia para depois destas quatro mudanças. Ela não basta agora: ainda faltam a conferência dele na tela e a suíte de banco em ambiente limpo. Este relatório não autoriza migration hospedada nem publicação.

---

## Decisões necessárias do responsável

- Aceitar, ou não, as ressalvas de cobertura do QA (tela do Sócio, mês com divisão gravada, cliente inativo com dia vencido, suíte de banco em ambiente limpo) e fazer a conferência na tela.
- Pedir, ou não, a suíte de banco completa em ambiente limpo antes de qualquer migration hospedada.
- Tratar SEG-AP-01 agora ou aceitar o achado baixo e seguir.
- Depois da conferência na tela e da suíte em ambiente limpo: confirmar de novo, ou não, a migration no banco hospedado e a publicação. A confirmação anterior não vale sozinha para este passo.
