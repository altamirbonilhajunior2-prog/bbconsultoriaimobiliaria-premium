# Saudação de leads e atendimento pela Íris — rascunho

Verificação em 03/12/2026. Preparação para revisão, sem ativação, submissão de modelo, envio de mensagens ou alteração em produção.

## Conexão verificada

- No portfólio B&B, a conta de mensagens `1078141245175884` está aprovada e mostra o número comercial com final **0636**, porém seu status é **Não verificado**. O Gerenciador informa **Nenhuma forma de pagamento válida** e impede iniciar mensagens sem regularizar o pagamento.
- Essa conta não tem modelos ativos: a lista mostra zero.
- Há outra conta B&B, `4487920268088800`, sem número cadastrado, e uma conta identificada como teste. Conta aprovada não comprova número pronto para envio.
- As configurações de WhatsApp e OpenAI existem na Vercel. A presença das configurações não comprova validade dos acessos nem que apontem para o número real. Não foram revelados valores secretos, ampliadas permissões ou alteradas conexões.
- O código atual envia texto em resposta a mensagens recebidas; não inicia uma saudação ao receber um formulário. O cadastro de leads da Meta é separado do webhook do WhatsApp.
- Não foram acessadas conversas privadas, realizados testes pagos nem enviadas mensagens a clientes. A entrega e o recebimento de respostas ainda precisam de teste controlado após regularizar a conexão.

## Material preparado

`whatsapp-iris-welcome-draft.json` contém a proposta do modelo `bb_iris_boas_vindas_v1`, em português, estimado conservadoramente como Marketing. A classificação final depende da Meta. Usar somente o primeiro nome.

Após um lead novo e autorizado entrar no CRM:

1. Conferir origem permitida, autorização documentada para contato, ausência de atendimento humano em andamento, bloqueio de mensagens e saudação anterior. Cadastro de formulário sozinho não substitui a verificação do texto da autorização.
2. Enviar uma saudação aprovada, sem disparar retroativamente para a base existente. Registrar entrega/falha no histórico, sem criar outro cliente.
3. Esperar a resposta. A Íris aproveita os dados já informados no formulário e pergunta apenas o que faltar, uma pergunta de cada vez: compra/aluguel, tipo de imóvel, região, faixa de valor e preferências.
4. Ao solicitar corretor, interromper a IA e encaminhar o resumo. Ao responder SAIR/PARAR/CANCELAR ou pedir para não receber mensagens, interromper envios.
5. Responder livremente apenas na janela de 24 horas após mensagem do cliente. Sem resposta, não insistir. Não registrar contato humano realizado por causa de uma saudação automática.

Jaguary deve ser excluído por origem, formulário `29510466135274525`, imóvel `BBC062` e conversa existente, não apenas pelo texto do nome da campanha. Não reutilizar uma conversa do Jaguary nem trocar seu webhook, modelo, instruções ou credenciais. As rotas, modelo Prisma, código da IA existente e Demi-suítes permanecem sem alteração.

## Custos de referência

Tarifas consultadas no seletor oficial da Meta com Brasil/BRL em 03/12/2026:

| Item | Referência |
| --- | ---: |
| Saudação entregue, estimada como Marketing | R$ 0,3217 |
| Primeiras 1.000 respostas de serviço por mês/número | Franquia Meta |
| Resposta de serviço após a franquia | R$ 0,0350 |
| IA de referência atual, GPT-5.4 nano | US$ 0,20/1 milhão de tokens de entrada + US$ 1,25/1 milhão de saída |

Exemplo ilustrativo: uma saudação e 10 respostas da Íris por lead; 1.500 tokens de entrada e 200 de saída por resposta; toda a franquia mensal disponível. Não é consumo medido nem limite garantido.

| Leads no mês | Saudações | Respostas de serviço | Total Meta | IA estimada, separada |
| ---: | ---: | ---: | ---: | ---: |
| 100 | R$ 32,17 | 1.000, na franquia | R$ 32,17 | US$ 0,55 |
| 300 | R$ 96,51 | 3.000, sendo 2.000 pagas | R$ 166,51 | US$ 1,65 |
| 500 | R$ 160,85 | 5.000, sendo 4.000 pagas | R$ 300,85 | US$ 2,75 |

Se a franquia já tiver sido consumida por outros atendimentos no mesmo número, somar até R$ 35,00 aos exemplos. A moeda real da conta ainda não está definida/confirmada. Valores não incluem tributos, câmbio, eventual fornecedor e consumo adicional de hospedagem/banco. Não foi contratada nova mensalidade nem alterado orçamento de anúncios.

A documentação técnica da Meta já reflete a cobrança de serviço a partir de 01/10/2026; o texto promocional da página comercial ainda menciona gratuidade sem esse detalhe. A estimativa segue a documentação técnica e o seletor de tarifas atual. O modelo de IA atual está marcado como depreciado; avaliar disponibilidade antes de ativar o novo fluxo, sem modificar a IA do Jaguary.

## Pendente antes de ativar

1. Aprovação do usuário para custos e teto de gasto do novo fluxo.
2. Regularizar/verificar o número e o pagamento na conta correta, preservando o WhatsApp Business e a IA do Jaguary. Confirmar acesso, assinatura do webhook e correspondência entre conta, número e configurações de produção.
3. Revisar a autorização dos formulários e a lista exata de origens elegíveis. Não presumir autorização para toda a base antiga.
4. Submeter o modelo e aguardar aprovação da Meta.
5. Implementar o disparador isolado com fila persistente, deduplicação, controle de custo, tratamento de entrega/falha e cancelamento. O webhook atual lê apenas mensagens de texto; as respostas dos botões exigem tratamento próprio para este novo fluxo. A preparação não é um disparador executável.
6. Testar envio, resposta, passagem ao corretor, cancelamento e registros no CRM com contato de teste autorizado; comprovar exclusão do Jaguary antes de ativar.

## Fontes

- [Tarifas oficiais Meta — seletor Brasil/BRL](https://whatsappbusiness.com/products/platform-pricing/#rates)
- [Regras de cobrança, franquia e janela de atendimento](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [Política de mensagens e autorização](https://whatsappbusiness.com/policy/)
- [Modelo de IA e preços](https://developers.openai.com/api/docs/models/gpt-5.4-nano)
