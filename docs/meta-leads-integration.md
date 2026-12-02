# Formulários Meta → CRM B&B

Endpoint independente: `GET/POST /api/meta-ads-leads`. Não alterar o webhook WhatsApp nem a assistente Íris.

Configuração no servidor (nunca no código ou navegador público):

- `META_LEADS_ENABLED=true` somente após testes. Sem isso, POST retorna 503 para permitir reentrega.
- `META_LEADS_ENABLED=test` permite validar o callback público apenas com dados fictícios oficiais da Meta. Contatos reais retornam 503, sem gravação, até a ativação após validação. A assinatura, Página e formulários continuam obrigatórios.
- `META_LEADS_PAGE_ID`: Página autorizada.
- `META_LEADS_PAGE_TOKEN`: token de Página duradouro com permissões de recuperação de leads.
- `META_LEADS_APP_SECRET`: segredo do aplicativo exclusivo B&B CRM Leads que envia os eventos. Não reutilizar nem modificar as credenciais da Íris/WhatsApp.
- `META_LEADS_VERIFY_TOKEN`: valor aleatório exclusivo para validar o callback.
- `META_LEADS_FORMS`: JSON que permite apenas os formulários revisados, exemplo `{"FORM_ID":{"label":"Jaguary","propertyCode":"BBC062"},"OTHER_FORM_ID":{"label":"Portal","propertyCode":"GERAL"}}`.

Na Meta: configurar objeto **Page**, campo **leadgen**, com este callback; conceder acesso aos leads da Página e instalar o app na Página preservando as assinaturas existentes. Nunca substituir a configuração de `whatsapp_business_account`. O acesso pode exigir aprovação da Meta; um teste técnico não comprova aprovação para leads reais.

O servidor verifica HMAC SHA-256 sobre os bytes originais; aceita somente Página/formulários configurados; busca os dados pela Graph API v27.0; valida o formulário devolvido; grava PortalLead com trava transacional e marcador estável por ID Meta. Reentregas não sobrescrevem observações. O mesmo telefone pode ter manifestações distintas de interesse; elas não são eliminadas automaticamente. Não fabrica consentimento de publicidade ou dados de atribuição.

Leads oficiais de teste, com ambos os campos dummy de nome e telefone, são identificados como TESTE META ADS, encerrados e não atribuídos. Nenhuma mensagem é enviada pela integração. Leads do Jaguary recebem vínculo BBC062; leads do Portal recebem interesse geral. Perguntas e e-mail ficam nas observações.

Validar antes de ativar anúncios:

1. Testes unitários, TypeScript, lint e build.
2. Testar callback e lead real da ferramenta de testes Meta no ambiente de teste. Confirmar uma única gravação, origem, preferências e vínculo correto; repetir entrega.
3. Configurar produção e repetir teste oficial, identificando-o como teste. Conferir que a IA Jaguary e seu webhook continuam intactos.
4. Somente então ativar campanha de leads Portal e desativar a campanha de tráfego substituída, mantendo R$ 40/dia destinados ao Portal; conferir orçamento da campanha Jaguary sem alterá-lo.

Fontes: https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-leadgen e https://developers.facebook.com/documentation/ads-commerce/marketing-api/guides/lead-ads/retrieving
