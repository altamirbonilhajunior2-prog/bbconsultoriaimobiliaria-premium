import assert from "node:assert/strict";
import test from "node:test";
import { leadGreeting, type LeadGreetingContext } from "./lead-greeting";
import { clientWhatsAppUrl } from "./whatsapp";

const afternoon = new Date("2026-12-14T16:00:00Z");
const context: LeadGreetingContext = {
  sourcePage: "/meta-ads/formularios/synthetic", propertyCode: "GERAL",
  consultantName: "Altamir Bonilha", notes: [
    "Campanha/formulário: Portal — perfil, finalidade e prazo",
    "E-mail: cliente@example.test",
    "Você procura um imóvel para comprar ou alugar?: alugar",
    "Você procura um imóvel para morar ou investir?: moradia",
    "Em que momento está sua busca?: quero_comprar_ou_alugar_em_breve",
    "Qual tipo de imóvel e em qual cidade ou bairro você procura?: Apartamento 3 quartos, 2 banheiros, 2 vagas no Jardim das Indústrias, SJC",
    "Quantos dormitórios e qual metragem aproximada você procura?: 3 quartos, 90 m²",
    "Observações: conversa interna que não deve ser enviada",
    "Renda mensal: R$ 99.999",
    "lead_id: segredo123",
  ].join("\n"),
};

test("locação usa respostas em tom leve sem perguntar localização já preenchida nem incluir notas privadas", () => {
  const before = JSON.stringify(context);
  const message = leadGreeting("Nilda Cordeiro", context, afternoon);
  assert.match(message, /Olá, Nilda! Boa tarde/);
  assert.match(message, /Sou o Bonilha, da B&B/);
  assert.match(message, /para alugar e morar/);
  assert.match(message, /Jardim das Indústrias/);
  assert.match(message, /90 m²/);
  assert.match(message, /pretende alugar em breve/);
  assert.match(message, /Me conta um pouco mais/);
  assert.doesNotMatch(message, /Tem algum bairro/);
  assert.doesNotMatch(message, /example|interna|99.999|segredo|_/);
  assert.equal(JSON.stringify(context), before);
  const href = new URL(clientWhatsAppUrl("Nilda", "12999990000", false, message)!);
  assert.equal(href.searchParams.get("text"), message);
  assert.equal(href.pathname, "/5512999990000");
});

test("Google respeita valor já preenchido e pergunta localização ausente", () => {
  const message = leadGreeting("Rodolfo", {
    sourcePage: "/google-ads/formularios/test", consultantName: "Ana Silva",
    notes: "Tipo de imóvel: Apartamento\nFaixa de valor: Até R$ 750 mil\nFinalidade de utilização: Moradia\nPrazo de compra: Nos próximos meses\nQuantos quartos você gostaria de ter?: 3 dormitórios",
  }, afternoon);
  assert.match(message, /Sou Ana, da B&B/);
  assert.match(message, /750 mil/);
  assert.match(message, /3 dormitórios/);
  assert.match(message, /bairro de preferência/);
  assert.doesNotMatch(message, /Qual faixa|Bonilha/);
});

test("imóvel específico usa referência e não inventa preço ou características", () => {
  const message = leadGreeting("Gabrielle", {
    sourcePage: "/meta-ads/formularios/test", notes: "Finalidade: Moradia",
    propertyCode: "BBA999", propertyTitle: "Duplex de exemplo",
  }, afternoon);
  assert.match(message, /Duplex de exemplo \(BBA999\)/);
  assert.match(message, /Me conta um pouco mais/);
  assert.match(message, /https:\/\/www\.bbconsultoriaimoveis\.com\.br\/imovel\/bba999/);
  assert.doesNotMatch(message, /R\$|58|62|disponível|quartos/);
});

test("saudação respeita horário de São Paulo e dados ausentes têm alternativa leve", () => {
  for (const [iso, expected] of [["2026-12-14T14:59:00Z", "Bom dia"], ["2026-12-14T15:00:00Z", "Boa tarde"], ["2026-12-14T21:00:00Z", "Boa noite"]]) {
    const message = leadGreeting("Lauro", { sourcePage: "/contato", notes: null, consultantName: "Bonilha" }, new Date(iso));
    assert.ok(message.includes(expected));
    assert.match(message, /Me conta um pouco mais do que você procura\?/);
  }
});

test("contatado continua sem mensagem inicial e sem disparo automático", () => {
  const message = leadGreeting("Ana", context, afternoon);
  assert.equal(clientWhatsAppUrl("Ana", "12999990000", true, message), "https://wa.me/5512999990000");
  assert.equal(clientWhatsAppUrl("Ana", "", false, message), null);
});

test("OLX não trata recado livre como resposta do formulário", () => {
  const message = leadGreeting("Ana", { sourcePage: "/grupo-olx/leads/test", notes: "Mensagem: texto privado\nTipo de imóvel: não usar" }, afternoon);
  assert.doesNotMatch(message, /privado|não usar/);
  assert.match(message, /Me conta um pouco mais/);
});

test("quando localização e valor constam no perfil não repete perguntas", () => {
  const message = leadGreeting("Ana", { ...context, notes: context.notes + "\nQual faixa de preço você procura?: Até R$ 3 mil" }, afternoon);
  assert.match(message, /Tem algo que não pode faltar no imóvel/);
  assert.doesNotMatch(message, /Qual faixa|Tem algum bairro/);
});

test("Alta Vista usa o modelo aprovado com finalidade da Meta e link público", () => {
  const message = leadGreeting("David Chagas", {
    sourcePage: "/meta-ads/formularios/test", consultantName: "Bonilha",
    propertyCode: "BBA109", propertyTitle: "Apartamentos à venda no Residencial Alta Vista",
    notes: "Você busca o imóvel para moradia ou investimento?: moradia\nComo você prefere continuar?: receber_informações\nEm que momento está sua busca?: quero_comprar_em_breve\nE-mail: contato@example.test\nObservações: nota interna",
  }, afternoon);
  assert.match(message, /Olá, David! Boa tarde/);
  assert.match(message, /Sou Bonilha, consultor da B&B Consultoria Imobiliária/);
  assert.match(message, /no Alta Vista, no Urbanova, para moradia/);
  assert.match(message, /fotos e os detalhes dos apartamentos:\nhttps:\/\/www\.bbconsultoriaimoveis\.com\.br\/imovel\/bba109/);
  assert.match(message, /Quer que eu te passe também as opções disponíveis e as condições de compra por aqui\?/);
  assert.doesNotMatch(message, /prefere agendar|Me conta um pouco mais|pretende comprar/);
  assert.doesNotMatch(message, /example|interna|receber_informa|origem=crm|\/admin/);
  const href = new URL(clientWhatsAppUrl("David", "21999990000", false, message)!);
  assert.equal(href.searchParams.get("text"), message);
});

test("Pátio usa seu próprio link e só menciona finalidade quando informada", () => {
  for (const [notes, expected] of [["Finalidade: Investimento", ", para investimento"], [null, ""]] as const) {
    const message = leadGreeting("Cliente Exemplo", {
      sourcePage: "/google-ads/formularios/test", notes, consultantName: "Bonilha", propertyCode: "bba002",
    }, afternoon);
    assert.match(message, /Olá, Cliente! Boa tarde/);
    assert.ok(message.includes(`Vi seu interesse no Pátio, em São José dos Campos${expected}. Separei o link`));
    assert.match(message, /imovel\/bba002/);
    assert.match(message, /opções disponíveis e as condições de compra por aqui\?/);
    assert.doesNotMatch(message, /Alta Vista|Belle Mont|apresentação completa|para moradia/);
  }
});

test("Belle Mont usa texto aprovado com apresentação, condições e disponibilidade", () => {
  const message = leadGreeting("Gabrielle", {
    sourcePage: "/meta-ads/formularios/test", notes: null, consultantName: "Bonilha",
    propertyCode: "bba137", propertyTitle: "Belle Mont",
  }, afternoon);
  assert.match(message, /no Belle Mont, em Campos do Jordão/);
  assert.match(message, /imovel\/bba137/);
  assert.equal(message, "Olá, Gabrielle! Boa tarde, tudo bem? Sou o Bonilha, da B&B Consultoria Imobiliária.\n\nVi seu interesse no Belle Mont, em Campos do Jordão. Separei o link para você conhecer as fotos e os detalhes dos apartamentos:\nhttps://www.bbconsultoriaimoveis.com.br/imovel/bba137\n\nTambém estou te enviando a apresentação completa do empreendimento para você conhecer melhor.\n\nQuer que eu te passe mais informações sobre as condições de compra e a disponibilidade?");
  assert.doesNotMatch(message, /para morar|para investir|R\$|studio|58|62/);
});

test("locação com imóvel preserva intenção, respostas e link público", () => {
  const message = leadGreeting("Ana", { ...context, propertyCode: "BBC002", propertyTitle: "Casa no Alphaville" }, afternoon);
  assert.match(message, /imovel\/bbc002/);
  assert.match(message, /pretende alugar em breve/);
  assert.doesNotMatch(message, /condições de compra/);
});

test("sem referência válida não inventa link ou imóvel", () => {
  for (const code of [undefined, "GERAL", "../admin", "https://example.test", "BBA109?origem=crm"]) {
    const message = leadGreeting("Ana", { ...context, propertyCode: code }, afternoon);
    assert.doesNotMatch(message, /https:\/\/|Separei o link/);
  }
});


test("casa BBC109 usa título real e preferência por visita", () => {
  const message = leadGreeting("Marina Silva", {
    sourcePage: "/meta-ads/formularios/test", consultantName: "Bonilha",
    propertyCode: "BBC109", propertyTitle: "Casa à venda no Jardim Ismênia em São José dos Campos",
    notes: "Como você prefere continuar?: agendar_visita",
  }, afternoon);
  assert.match(message, /Olá, Marina!/);
  assert.match(message, /na casa no Jardim Ismênia em São José dos Campos/);
  assert.ok(message.includes("/imovel/bbc109"));
  assert.match(message, /Qual dia e horário ficam melhores/);
  assert.doesNotMatch(message, /ou prefere|Alta Vista|Belle Mont/);
});

test("conversar antes da visita não presume agendamento", () => {
  const message = leadGreeting("Ana", {
    sourcePage: "/meta-ads/formularios/test", propertyCode: "BBC109",
    notes: "Considerando o valor, qual é seu interesse nesta residência?: 2. Quero conversar com um consultor antes de agendar uma visita.",
  }, afternoon);
  assert.match(message, /Me conta um pouco mais/);
  assert.doesNotMatch(message, /Qual dia e horário/);
});

test("Marcelo recebe o texto aprovado, adaptado às respostas do Google", () => {
  const message = leadGreeting("Marcelo Silva", {
    sourcePage: "/google-ads/formularios/test", consultantName: "Bonilha", propertyCode: "GERAL",
    notes: "Finalidade de utilização: Moradia\nQuantos quartos você gostaria de ter?: 3 dormitórios\nQual faixa de preço você está procurando?: De R$ 1 milhão a R$ 2 milhões\nQuando você pretende fazer a compra?: Quero comprar em breve",
  }, afternoon);
  assert.equal(message, "Olá, Marcelo! Boa tarde, tudo bem? Sou o Bonilha, da B&B Consultoria Imobiliária.\n\nVi que você procura um imóvel para morar, com 3 dormitórios, na faixa de R$ 1 milhão a R$ 2 milhões, e pretende comprar em breve.\n\nMe conta um pouco mais do que você procura? Tem algum bairro de preferência ou algo que não pode faltar no imóvel? Assim consigo separar opções que combinem com você.");
});

test("não transforma prazo negativo ou livre em intenção de comprar agora", () => {
  const message = leadGreeting("João", {
    sourcePage: "/google-ads/formularios/test", notes: "Prazo de compra: Não pretendo comprar em breve\nFinalidade: Investimento\nFaixa de valor: Acima de R$ 2 milhões",
  }, afternoon);
  assert.match(message, /para investir/);
  assert.match(message, /com orçamento acima de R\$ 2 milhões/);
  assert.doesNotMatch(message, /você pretende comprar em breve/);
  assert.match(message, /Não pretendo comprar em breve/);
});
