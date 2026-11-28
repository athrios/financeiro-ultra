# Relatório da entrega · CAD-001 (Sócios, Clientes e Recebedores)

Data: 28/11/2026. Para o responsável pelo produto.

## 1. O que foi entregue

Três cadastros prontos, mais uma lista de consulta de apelidos. Nenhum cálculo nem movimentação de dinheiro: a feature só prepara os dados que Competências, Recebimentos e Rateio vão usar.

**Quem pode fazer o quê**
- **Administrador:** cadastra, edita, inativa e reativa sócios, recebedores e clientes. Também cuida dos apelidos e vê a lista consolidada de apelidos (Configurações > Apelidos).
- **Operador e Visualizador:** só consultam Clientes (com o documento completo, RAT-D023). Não veem Sócios, Recebedores nem Apelidos.
- **Sócio (login próprio) e usuário sem papel:** sem acesso. A regra é garantida no banco, não só na tela.

**Regras principais**
- **Sócio:** só nome e apelidos, sem CPF/CNPJ (RAT-D025).
- **Recebedor:** sempre pertence a um sócio. Guarda nome do titular e, se quiser, variações do nome, chaves Pix e contas bancárias, para reconhecer quem recebeu (RAT-D023).
- **Cliente:** pessoa física (CPF) ou empresa (CNPJ, inclusive o novo alfanumérico). O documento é opcional e não pode repetir, nem contra clientes inativos (RAT-D024). A mensalidade é obrigatória e maior que zero. Todo cliente ativo tem ao menos um sócio; a divisão será sempre 1/n (RAT-D015).
- **Aviso de possível duplicado:** ao salvar cliente com nome (ou nome fantasia) igual ao de outro, ou com apelido ativo igual ao nome de outro cliente, ativo ou inativo, o sistema avisa, mas deixa confirmar (RAT-D024).
- **Busca de cliente:** por nome, nome fantasia, documento e apelido. O documento é achado **pelo começo do número**, não por um trecho do meio (R-C17, decidido por você).
- **Inativar em vez de apagar:** nada é excluído. Sócio que está em qualquer cliente (ativo ou inativo) não pode ser inativado; o sistema lista os clientes. Ao inativar um sócio, seus recebedores ativos são inativados junto, com confirmação (RAT-D025).
- **Troca de sócios do cliente:** vale a partir de agora. O que já foi recebido não muda.
- **Limites (RAT-D026), só contam itens ativos:** sócio, 2 apelidos; cliente, 2 apelidos de nome e 2 de documento; recebedor, 30 variações de nome, 10 chaves Pix e 10 contas. Com a lista cheia, é preciso inativar um item antes de incluir ou reativar outro.
- **Auditoria:** toda alteração fica registrada (antes, depois, autor). O motivo é opcional (RAT-D021). Ainda não há tela para ler a auditoria; a leitura é pelo banco.

## 2. Como foi validado

- **Banco:** 4 alterações novas no banco de dados (migrations com as tabelas, regras e funções dos três cadastros). Nada foi aplicado no Supabase hospedado.
- **Testes (rodada final 4d):** banco 1272 de 1272; lint e tipos sem erro; 932 testes unitários em 50 arquivos; build e checagem de segredos no pacote ok; ponta a ponta 200 de 200 em 10 arquivos. Um teste falhou na primeira execução por dado de teste desatualizado e foi corrigido e revalidado.
- **Segurança:** **LIBERADO** (`05-seguranca.md`). Nenhum risco crítico, alto, médio ou baixo aberto, só informativos.
- **QA:** sem bug crítico, alto ou médio (`06-qa.md`). Aprovado pela conferência do responsável no navegador (29 passos, 28/11/2026: "Teste realizado e aprovado"); veredito final na seção 15 do `06-qa.md`.

## 3. O que depende de você (em ordem)

1. **Conferir no navegador: feito em 28/11/2026.** Você executou o roteiro de 29 passos (`06-qa.md`, seção 12) e aprovou.
2. **Merge na main: autorizado por você depois da conferência aprovada.** A branch `cad-001/socios-clientes` está no GitHub com dois commits (`b6ea1cb`, código, banco e testes; `2f26995`, documentação e decisões RAT-D023 a RAT-D026). A main não mudou. Atenção: a branch foi criada em cima dos dois commits da E9 da FND (Render, Next 16.4.6 e zod), que estão só na branch `fnd-001/e9`. Um merge da CAD leva esses dois commits junto.
3. **Fechamento da FND na Vercel (adiado por você, não feito).** Voltar os textos do Render (README, checklist, CLAUDE.md, RAT-D022 e P-26) para a Vercel, registrar que os membros são cadastrados pelo painel e levar a correção do Next 16.4.6 para a main. DECISÃO PENDENTE: quando fazer. A Vercel precisa estar resolvida antes do item 4, para não publicar no provedor errado; o item 2 só se liga a isso porque leva junto os dois commits da E9.
4. **E11: aplicar as 4 migrations no Supabase hospedado e publicar.** Só você autoriza e executa.
5. **Valores de exemplo antigos no histórico público do GitHub** (um CPF, um CNPJ e um e-mail genérico da FND, trocados nos arquivos desta feature; restam 3 ocorrências nos docs da FND e no legado, ver seção 5). A segurança não recomenda reescrever o histórico. DECISÃO PENDENTE: aceitar ou não.

## 4. O que fica para os próximos módulos

- **Recebimentos, reconhecimento (SEG-CAD-08):** ao identificar quem recebeu, só valem recebedor ativo e sócio ativo. Hoje, inativar um recebedor não inativa suas chaves Pix e contas; sem essa regra, um comprovante para uma chave de recebedor inativo seria atribuído ao sócio.
- **Código de resposta das páginas (SEG-CAD-07):** a tela "Registro não encontrado" avisa o navegador que deu certo, em vez de "não existe". Não expõe dado; só importa se um dia houver monitoramento.
- **Dados pessoais antes de dados reais (SEG-CAD-10, P-20):** a auditoria guarda CPF, CNPJ, Pix e conta sem ocultar e para sempre. Falta decidir prazo e ocultação. O CPF de quem paga em nome do cliente aparece para Operador e Visualizador (precisa entrar no inventário da LGPD). Orientar a equipe a não pôr dado pessoal em "Observações". Dados reais só entram depois de resolvidos P-20, P-26 (servidor em Virginia e LGPD) e P-05c2 (plano gratuito).
- **Importação de comprovantes (SEG-CAD-13):** a ocultação de dados nos logs não cobre CNPJ com máscara incompleta, Pix de telefone ou aleatório e conta. Risco baixo hoje; reavaliar quando a importação gravar esses valores em log.
- **SEG-CAD-12 e 15:** vetores de teste sintéticos. Fechado: os dados de teste agora seguem uma convenção só com valores fictícios.
- **SEG-CAD-14:** listas com muitas repetições do mesmo valor demoram, mas só o Administrador chega lá e não afeta ninguém. Reabrir se a importação automática passar a gravar cadastros.
- **Qualquer escrita futura (R-D14):** importação ou Recebimentos precisam passar pela conferência de limites do banco, senão contornam a RAT-D026.
- **Informativo (B4-09):** chamadas diretas ao banco para inativar um id inexistente devolvem erro 500; a tela nunca chega aí. Revisar numa feature futura.
- **U-C11:** trocar um sócio em vários clientes de uma vez não existe. Retirar um sócio de muitos clientes é trabalhoso, um a um. DECISÃO PENDENTE: se vale uma ferramenta em lote.
- **U-C18:** a primeira coluna da lista de clientes não fica fixa no tablet. Só volta ao escopo se, entre 768 e 1023 px, a página rolar na horizontal fora da tabela (passo do roteiro).

## 5. Pontos menores conhecidos

- O risco R-A06 do plano ainda cita os 4 tipos antigos de apelido. Texto desatualizado; o plano só muda a seu pedido.
- R4D-25: o comando que cria os usuários de teste e o teste automático tratam espaços no começo ou no fim da senha de forma diferente; evite espaço nas pontas da senha de teste. É ferramenta da FND, não defeito do app.
- Fora desta branch, `03-ui-ux.md` (linha 21) e `05-seguranca.md` (linha 328) da FND e o seed de `docs/legado` ainda têm valores de exemplo antigos.
- Na conferência, em `npm run dev`, apareceu um aviso só de desenvolvimento no console (biblioteca de componentes): nos formulários de login e de recuperar senha, o valor inicial do e-mail muda depois de um login recusado. Não quebra nada, o e-mail continua preenchido, e não aparece em `npm run start`. É código da FND; fica para o fechamento da FND.
- Uma instabilidade de 30 s apareceu uma vez no teste de acesso. O limite foi elevado para 90 s e a execução isolada passou; o fim da instabilidade é esperado, não provado por repetição. Observação baixa.
