# Saudação e atendimento de leads pela Íris

Implementação de 03/12/2026. Não ativada e não publicada em produção.

## Comportamento

- Um novo contato elegível recebe uma única saudação por WhatsApp usando um modelo previamente aprovado. A criação pelo portal, Google Ads e Meta Ads agenda o processamento depois da resposta do formulário. O contato continua salvo mesmo se a tarefa de WhatsApp falhar.
- O cliente e o imóvel de interesse ficam vinculados ao lead. Mensagens, entrega, falhas e passagem ao corretor aparecem no CRM. O painel da ficha permite assumir o atendimento; a saudação sozinha não altera `NOVO` nem `contactedAt`.
- A Íris pergunta apenas os dados ainda ausentes. Pedido de corretor, conteúdo não textual, falha da interpretação ou limite de 12 respostas encaminham o atendimento no CRM. Não há envio automático de resumo a um telefone de corretor fora da janela do WhatsApp.
- SAIR/PARAR/CANCELAR e pedidos equivalentes bloqueiam os próximos envios. O bloqueio sobrevive à remoção do lead. Respostas livres exigem uma mensagem recente do cliente e expiram ao fechar a janela de 24 horas.
- Formulários e contatos do Jaguary e qualquer conversa anterior da Íris ficam excluídos. Os módulos existentes da IA e de envio não foram modificados. O webhook encaminha somente mensagens dos novos atendimentos para o módulo isolado e entrega os demais eventos ao fluxo anterior.
- Desligar `IRIS_LEADS_ENABLED` pausa envios e interpretação, mantendo o recebimento e o cancelamento das conversas já pertencentes ao novo fluxo. `IRIS_LEADS_INSTALLED` deve permanecer ativo depois da implantação para não devolver essas conversas ao fluxo anterior.

## Configuração necessária antes da ativação

1. Aplicar as duas migrações aditivas, após validação no banco de testes: sessões/mensagens e bloqueios persistentes. Não alteram imóveis, Demi-suítes ou conversas do Jaguary.
2. Confirmar o número comercial, acesso existente da Cloud API, pagamento e webhook de mensagens/entrega/coexistência. Não trocar credenciais, número ou assinaturas do Jaguary.
3. Aguardar aprovação de `bb_iris_boas_vindas_v1` (`pt_BR`), submetido em 03/12/2026 à conta `1078141245175884`. Modelo `1861379301781697`, categoria Marketing, status confirmado **Em análise**, zero mensagens enviadas. Inclui o corpo do rascunho e os botões Comprar, Alugar e Falar com corretor. O código envia um parâmetro de primeiro nome e os três parâmetros dos botões.
4. Conferir cada formulário de Google/Meta: sua autorização precisa permitir contato via WhatsApp. Configurar `IRIS_LEADS_APPROVED_FORMS` como mapa de `google:ID`/`meta:ID` para o texto real da autorização revisada. Nenhum formulário é autorizado por padrão. O formulário do Jaguary é expressamente recusado.
5. Configurar `IRIS_LEADS_INSTALLED=true`, `IRIS_LEADS_PHONE_NUMBER_ID`, `IRIS_LEADS_TEMPLATE`, `IRIS_LEADS_STARTED_AT` (instante da ativação), e somente após os testes reais `IRIS_LEADS_ENABLED=true`. Nunca usar uma data antiga para disparar a base histórica.
6. Configurar um agendamento autenticado com `CRON_SECRET` para `GET /api/iris-leads/dispatch`. Ainda não foi criado um agendamento nem contratado plano. Ele recupera tarefas interrompidas depois da gravação do formulário. A recuperação examina até 100 leads recentes e cada execução envia até 5 mensagens.

## Limites e falhas

Limites conservadores do novo fluxo: até 100 tentativas de saudação e 1.000 respostas por mês, horário de Brasília. Podem ser reduzidos por `IRIS_LEADS_MAX_GREETINGS` e `IRIS_LEADS_MAX_REPLIES`; valores superiores são recusados. Não alteram o orçamento de anúncios nem o uso do Jaguary. Não são um teto financeiro de toda a conta: a franquia WhatsApp é compartilhada, há tokens de IA, moeda e tributos.

A tentativa é reservada antes da chamada externa. Falha/timeout não provoca reenvio automático; o CRM mostra envio sem confirmação, e o callback pode reconciliar a entrega. Uma tarefa abandonada em SENDING passa a UNKNOWN após dois minutos no próximo processamento. Não reutilizar ou apagar esses registros para tentar novamente sem conferir a entrega.

## Verificação realizada e pendente

- Migrações aplicadas somente ao banco isolado `fix-attendance-lead-status`.
- Simulação sem chamadas reais à Meta/OpenAI, com rollback dos dados sintéticos: deduplicação, consentimento, exclusão do Jaguary, passagem intacta de seus eventos, respostas, histórico, cancelamento, recebimento com o fluxo pausado, janela expirada, passagem ao corretor, limite mensal e reconciliação de entrega.
- Comparação de quantidade e hash de Demi-suítes antes/depois sem mudança.
- TypeScript e build passaram; 101 testes unitários passaram. Após o reforço da data original de envio do Google Ads, os oito testes diretamente afetados e TypeScript passaram novamente. Lint do código exclui `tmp/**`, pasta local não publicada, e mantém cinco avisos preexistentes; lint dos arquivos alterados sem avisos/erros.
- Pendente: revisão dos consentimentos reais, aprovação do modelo, conexão/pagamento do número, agendamento, teste de entrega/resposta no WhatsApp, teste visual autenticado do painel e publicação via PR.

Não confundir aprovação dos testes simulados com envio real comprovado. A conta consultada mostrou número não verificado e ausência de forma de pagamento válida. Não ativar antes de resolver e validar essas pendências.
