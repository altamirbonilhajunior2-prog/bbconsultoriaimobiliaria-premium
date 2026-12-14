# Integração OLX, ZAP Imóveis e VivaReal — prévia

Preparado em 11/12/2026. Publicação da URL autorizada em 14/12/2026. O cadastro no Canal Pro será feito pelo responsável; esta mudança não contrata plano nem modifica imóveis, clientes ou campanhas.

## XML dos imóveis

Arquivo local: `bb-cinco-imoveis-previa.xml`.

URL de integração (confirmar HTTP 200 e conteúdo após o deploy antes de enviar):

`https://www.bbconsultoriaimoveis.com.br/integracoes/olx/imoveis.xml`

| Referência | Imóvel | Preço | Fotos | Publicação proposta |
| --- | --- | ---: | ---: | --- |
| BBA130 | Rooftop Vista Verde | R$ 475.000 | 7 | Destaque padrão |
| BBA037 | Jardim das Indústrias | R$ 650.000 | 7 | Padrão |
| BBA088 | Attuale | R$ 699.990 | 7 | Padrão |
| BBA054 | Maxximo Viver | R$ 745.000 | 7 | Padrão |
| BBA023 | Bosque do Paratehy, Urbanova | R$ 740.000 | 7 | Padrão |

Urbanova com mobília incluída, conforme confirmação do responsável. As demais ressalvas sobre mobília continuam nas descrições da prévia. A configuração de quatro anúncios comuns e um destaque corresponde ao plano básico informado; nenhum Turbo foi adicionado.

O arquivo usa as referências do CRM e as mesmas fotos selecionadas no PDF. Preço, área, dormitórios, vagas e taxas serão lidos do cadastro a cada acesso ao feed. Imóvel vendido, alugado, reservado, removido ou não publicado deixa de ser enviado. A substituição por outra referência depende de atualizar a seleção; não entra um sexto imóvel automaticamente.

A URL fica disponível ao publicar esta mudança. A variável `OLX_FEED_ENABLED=false` permite suspender a resposta com HTTP 503. Publicar a URL não cadastra nem ativa anúncios no Canal Pro. A leitura é somente de consulta e não modifica cadastros. O Grupo OLX informa processamento em ciclos de aproximadamente 12 horas.

## CEPs e privacidade

Três CEPs não estavam no CRM. Foram conferidos pelo logradouro no ViaCEP e usados apenas na configuração do XML, sem alterar os imóveis:

- BBA023: 12244-122 — Avenida Doutor José Vieira Lopes da Costa.
- BBA037: 12240-180 — Rua Leme.
- BBA054: 12236-495 — Rua Maurício Cardoso.

O complemento de apartamento, proprietários, observações internas e coordenadas exatas não são enviados. A exibição de localização foi configurada como bairro. IPTU sem periodicidade conhecida foi omitido; apenas o período conhecido é convertido para anual. Condomínio ocultado no CRM não será enviado.

## Recebimento dos leads no CRM

**Receptor implementado; ativação pendente da chave, homologação e associação da conta no Grupo OLX. O XML não traz os contatos de volta.**

A documentação prevê uma segunda conexão, por webhook HTTPS, homologada pelo Grupo OLX. Ela poderá entregar os contatos gerados nos portais incluídos no contrato ao CRM. O receptor específico é `POST /api/olx-leads`. Sem `OLX_LEADS_SECRET_KEY`, responde HTTP 503 e não grava dados; com credencial incorreta, responde 401. A chave deve ser a emitida/confirmada pelo Grupo OLX, usando Basic Authentication com usuário `vivareal`.

Fluxo proposto: OLX/ZAP/VivaReal → conexão homologada → novo lead no CRM → atendimento pela equipe.

| Informação recebida | Uso proposto no CRM |
| --- | --- |
| Nome, DDD e telefone | Identificação e botão de WhatsApp |
| E-mail e mensagem | Dados do contato e registro integral da solicitação |
| clientListingId | Vincular à referência BBA130, BBA037, BBA088, BBA054 ou BBA023 |
| originLeadId | Impedir duplicação em reenvios, inclusive simultâneos |
| timestamp | Preservar a data original da solicitação |
| leadOrigin e extraData.leadType | Identificar origem informada e canal: formulário, chat, visita etc. |
| extraData.leadCerto | Distinguir interesse em imóvel semelhante do interesse direto neste anúncio |

O campo `leadOrigin` documentado para anúncios é `Grupo OLX`; ele não garante distinguir OLX, ZAP e VivaReal individualmente. A separação por portal precisa ser confirmada na homologação, sem inventar a origem.

Cliques no WhatsApp ou visualizações de telefone não comprovam mensagem enviada ou atendimento realizado. A integração deve manter essa distinção. Novas solicitações ficam como Novo, sem modificar cadastros, etapas ou históricos anteriores. Reenvios com o mesmo originLeadId não duplicam nem sobrescrevem o atendimento. O vínculo ao cliente continua pelo fluxo existente de atendimento, que confere o telefone e recusa correspondências ambíguas. Não haverá mensagem automática neste trabalho.

Antes da ativação: configurar em segredo a chave fornecida/confirmada pelo Grupo OLX, validar a entrega com o simulador oficial, concluir a homologação e associar a conta B&B. A validação automatizada local cobre autenticação, referência, mensagem integral, reenvios simultâneos, preservação de atendimentos, falhas de armazenamento e resumo do contato; não substitui o teste oficial de ponta a ponta. Nenhum teste foi gravado em produção.

E-mail informado para relatórios e cópia de contatos: **altamirbonilhajunior2@gmail.com**. Ele complementa a entrega ao CRM, não a substitui. A atendente confirmou que integrar anúncios por XML não gera cobrança adicional. A resposta não confirma, por si só, que a conexão de leads já esteja habilitada para este CRM.

## Validação realizada

- Consulta atual dos cinco cadastros: disponíveis, publicados e com os preços acima.
- XML interpretado pelo parser XML do sistema: cinco anúncios, 35 imagens, cinco capas, quatro STANDARD e um PREMIUM.
- Sete testes automatizados passaram: seleção, escape de caracteres, proteção de endereço, taxas, CEPs, fotos, exclusão de indisponíveis e falhas de leitura.
- Verificação TypeScript e lint dos arquivos alterados sem erros.
- O XSD oficial não pôde ser baixado: o endereço HTTP retornou 403; a tentativa HTTPS falhou na conexão. A validação formal com XSD e o processamento oficial ainda não foram realizados. Não afirmar homologação concluída.

## Fontes

- [Formato do cabeçalho](https://developers.grupozap.com/feeds/vrsync/elements/header.html)
- [Dados do anúncio](https://developers.grupozap.com/feeds/vrsync/elements/listing.html)
- [Características e valores](https://developers.grupozap.com/feeds/vrsync/elements/details.html)
- [Funcionamento do feed](https://developers.grupozap.com/feeds/integration.html)
- [Integração e homologação dos leads](https://developers.grupozap.com/webhooks/integration_leads.html)
- [Autenticação do webhook](https://developers.grupozap.com/webhooks/security.html)
- CEPs: https://viacep.com.br/ws/12244122/json/ ; https://viacep.com.br/ws/12240180/json/ ; https://viacep.com.br/ws/12236495/json/

## Homologação do receptor de leads — 14/12/2026

- Aplicação: B&B CRM.
- Empresa: Bonilha e Brum Empreendimentos Imobiliários Ltda.
- Perfil: Imobiliária (CRM próprio, exclusivo desta conta).
- Endpoint: https://www.bbconsultoriaimoveis.com.br/api/olx-leads
- E-mail corporativo informado pelo responsável: altamirbonilhajr@bbconsultoriaimobiliaria.com
- O formulário oficial não aceita Gmail/Outlook pessoal. O Gmail já indicado pode continuar como cópia operacional, se permitido no Canal Pro.
- A chave por CRM autentica o emissor, não identifica o anunciante. Este receptor deve ser associado exclusivamente à conta B&B; não cadastrar outros anunciantes.
- Solicitações de anúncios usam clientListingId para a referência; se o cadastro foi removido, a referência é preservada e sinalizada para conferência, sem perder o contato. Leads de financiamento sem anúncio entram como atendimento geral.
- Contatos apenas com e-mail são preservados; o botão WhatsApp só abre com telefone válido.
- Nenhum webhook de mensagens, IA, email de resposta ou WhatsApp é disparado.
- Aprovação oficial e entrega real ainda não confirmadas. Não marcar no formulário que a validação oficial passou antes de executá-la.
