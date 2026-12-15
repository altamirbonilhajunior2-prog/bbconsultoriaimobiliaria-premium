# Belle Mont - campanhas independentes

- Sem divulgação de preço. R$ 10/dia Google; R$ 10/dia Meta, combinado Instagram/Facebook.
- Não alterar campanhas existentes. Desde 15/12/2026, o cadastro BBA137 identifica os duplex de 58 e 62 m²; novos leads usam essa referência. Os contatos recebidos anteriormente com GERAL permanecem intactos.
- Google: callback exclusivo `/api/google-ads-leads/belle-mont`, mesma autenticação do callback existente. O callback original mantém o comportamento das campanhas atuais.
- Meta: adicionar somente `META_BELLE_MONT_FORM_ID=1607730914454640` ao ambiente. A lista original META_LEADS_FORMS não é modificada. O novo ID não sobrescreve mapeamentos existentes; remover a variável desabilita essa extensão.
- Formulário Meta: B&B | Belle Mont | Campos do Jordão | Dez 2026. Nome e telefone obrigatórios, português, revisão de informações; sem OTP nem Messenger/WhatsApp automático.
- Destino: `/lancamentos/belle-mont`; material original fornecido pelo cliente, sem preço ou rentabilidade prometida.
- Validar entrega oficial Google/Meta e reentrega sem duplicidade antes de ativar anúncios. Testes oficiais devem permanecer ENCERRADO e não atribuídos.

## Formulário com qualificação (04/12/2026)

- Nova versão Meta: `2028307031478467` — B&B | Belle Mont | Moradia e Investimento | Dez 2026.
- Habilitar com `META_BELLE_MONT_QUALIFIED_FORM_ID=2028307031478467`, preservando a variável do formulário original para entregas em trânsito.
- Pergunta obrigatória: “Você busca o imóvel para moradia ou investimento?” — Moradia, Investimento, Moradia e investimento.
- Pergunta obrigatória de resposta curta: “Qual perfil de imóvel você procura? Conte os dormitórios e as características que considera importantes.”
- Perguntas recebidas são armazenadas nas observações da nova manifestação e exibidas em Respostas do formulário. Não atualizar respostas nem histórico de contatos antigos.
- Substituir somente o formulário do anúncio Belle Mont após validar a entrega; manter R$ 10/dia, criativo, público e demais campanhas.

## Apartamentos duplex (09/12/2026)

- Nova versão: `1000066216095834` — B&B | Belle Mont | Apartamentos duplex | 09-12-2026.
- Habilitar com `META_BELLE_MONT_DUPLEX_FORM_ID=1000066216095834`; preservar os IDs anteriores para entregas em trânsito.
- Apresentação sem studios e sem preço: apartamentos duplex de 58 e 62 m² privativos, com 1 vaga. Perguntas e dados de contato preservados.
- Validar entrega oficial ao CRM antes de publicar a atualização do anúncio; manter orçamento e outras campanhas.

## Informações desejadas e prazo (11/12/2026)

- Formulário `1726745429157864`: B&B | Belle Mont | Duplex, informações e prazo | 11-12-2026.
- Habilitar com `META_BELLE_MONT_INFORMATION_FORM_ID=1726745429157864`, preservando todos os identificadores anteriores.
- Mantém finalidade e substitui perfil livre por “O que você gostaria de saber sobre os apartamentos duplex do Belle Mont?”, com plantas, condições de compra, localização/estrutura ou conhecer o projeto.
- Inclui “Em que momento está sua busca?”: comprar em breve, planejamento para os próximos meses ou conhecendo as opções. Entrega flexível desativada para manter as três perguntas.
- As respostas continuam no resumo existente do CRM. Não altera anúncios, orçamento nem histórico; publicar a troca do formulário na Meta somente após validar entrega.

## Referência BBA137 (15/12/2026)

- Callback Google exclusivo e as quatro versões configuradas dos formulários Meta usam `BELLE_MONT_PROPERTY_CODE=BBA137`, definido no código.
- O vínculo é aplicado somente na criação de novos leads; reentregas retornam o registro existente sem alterar referência, respostas, etapa, responsável ou histórico.
- Nenhuma migração de contatos, alteração de anúncios, formulários ou orçamento. Os identificadores e a autenticação das integrações permanecem iguais.
- O imóvel precisa existir no CRM: ausência gera falha temporária para reentrega, sem confirmação de recebimento de um lead não salvo.
