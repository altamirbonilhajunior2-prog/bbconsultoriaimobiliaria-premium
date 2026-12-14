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

test("locação usa respostas, pergunta só orçamento ausente e não inclui notas privadas", () => {
  const before = JSON.stringify(context);
  const message = leadGreeting("Nilda Cordeiro", context, afternoon);
  assert.match(message, /Olá, Nilda! Boa tarde/);
  assert.match(message, /Sou Bonilha, consultor/);
  assert.match(message, /para alugar, para morar/);
  assert.match(message, /Jardim das Indústrias/);
  assert.match(message, /90 m²/);
  assert.match(message, /quero comprar ou alugar em breve/);
  assert.match(message, /Qual faixa de aluguel/);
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
  assert.match(message, /bairro ou região/);
  assert.doesNotMatch(message, /Qual faixa|Bonilha/);
});

test("imóvel específico usa referência e não inventa preço ou características", () => {
  const message = leadGreeting("Gabrielle", {
    sourcePage: "/meta-ads/formularios/test", notes: "Finalidade: Moradia",
    propertyCode: "BBA999", propertyTitle: "Duplex de exemplo",
  }, afternoon);
  assert.match(message, /Duplex de exemplo \(BBA999\)/);
  assert.match(message, /Gostaria de receber mais informações/);
  assert.doesNotMatch(message, /R\$|58|62|disponível|quartos/);
});

test("saudação respeita horário de São Paulo e dados ausentes têm alternativa leve", () => {
  for (const [iso, expected] of [["2026-12-14T14:59:00Z", "Bom dia"], ["2026-12-14T15:00:00Z", "Boa tarde"], ["2026-12-14T21:00:00Z", "Boa noite"]]) {
    const message = leadGreeting("Lauro", { sourcePage: "/contato", notes: null, consultantName: "Bonilha" }, new Date(iso));
    assert.ok(message.includes(expected));
    assert.match(message, /Me conta por aqui\?/);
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
  assert.match(message, /Me conta por aqui/);
});

test("quando localização e valor constam no perfil não repete perguntas", () => {
  const message = leadGreeting("Ana", { ...context, notes: context.notes + "\nQual faixa de preço você procura?: Até R$ 3 mil" }, afternoon);
  assert.match(message, /Posso buscar algumas opções/);
  assert.doesNotMatch(message, /Qual faixa|Tem algum bairro/);
});
