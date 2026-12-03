# Belle Mont - campanhas independentes

- Sem divulgação de preço. R$ 10/dia Google; R$ 10/dia Meta, combinado Instagram/Facebook.
- Não alterar campanhas existentes nem Demi-suítes. Não há registro Property do Belle Mont no banco consultado em 03/12/2026; o interesse é identificado pelo título, com código GERAL, sem criar unidade fictícia.
- Google: callback exclusivo `/api/google-ads-leads/belle-mont`, mesma autenticação do callback existente. O callback original mantém o comportamento das campanhas atuais.
- Meta: adicionar somente `META_BELLE_MONT_FORM_ID=1607730914454640` ao ambiente. A lista original META_LEADS_FORMS não é modificada. O novo ID não sobrescreve mapeamentos existentes; remover a variável desabilita essa extensão.
- Formulário Meta: B&B | Belle Mont | Campos do Jordão | Dez 2026. Nome e telefone obrigatórios, português, revisão de informações; sem OTP nem Messenger/WhatsApp automático.
- Destino: `/lancamentos/belle-mont`; material original fornecido pelo cliente, sem preço ou rentabilidade prometida.
- Validar entrega oficial Google/Meta e reentrega sem duplicidade antes de ativar anúncios. Testes oficiais devem permanecer ENCERRADO e não atribuídos.
