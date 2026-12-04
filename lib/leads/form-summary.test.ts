import test from "node:test";
import assert from "node:assert/strict";
import { getLeadFormSummary } from "./form-summary";
import { parseGoogleAdsLead } from "./google-ads";
import { parseMetaLead } from "./meta";

const google = "/google-ads/formularios/test";
const meta = "/meta-ads/formularios/test";

test("apresenta perguntas antigas da Meta sem confundir metadados com respostas", () => {
  const notes = "Contato recebido pelo formulário do Meta Ads.\r\nCampanha/formulário: Jaguary\r\nform_id: 123\r\nad_id: 456\r\ncampaign_id: 789\r\nE-mail: pessoa_teste@example.test\r\nqual faixa de investimento você considera?: 1._até_r$_1.500.000,00\r\nem qual prazo você pretende comprar?: 3._de_6_a_12_meses\r\nObservações: liguei hoje";
  const summary = getLeadFormSummary(meta, notes)!;
  assert.equal(summary.form, "Jaguary");
  assert.deepEqual(summary.answers, [
    { question: "E-mail", answer: "pessoa_teste@example.test" },
    { question: "Qual faixa de investimento você considera?", answer: "1. até r$ 1.500.000,00" },
    { question: "Em qual prazo você pretende comprar?", answer: "3. de 6 a 12 meses" },
  ]);
});

test("sem respostas registradas não inventa preferências nem interpreta contatos do portal", () => {
  assert.deepEqual(getLeadFormSummary(google, "form_id: 123\ncampaign_id: 456")?.answers, []);
  assert.deepEqual(getLeadFormSummary(meta, null)?.answers, []);
  assert.equal(getLeadFormSummary("/contato", "Prazo: imediato"), null);
});

test("importação histórica preserva respostas e separa origem e observações", () => {
  const summary = getLeadFormSummary(meta, "lead_id: 1\nAnúncio: Casa\nConjunto: Público\nCampanha: Imóveis\nPlataforma: Facebook\nEnvio original do formulário: 2026-11-30\nQual seu interesse?: Estou comparando imóveis.\nImportação histórica autorizada. Sem envio de mensagem automática.")!;
  assert.deepEqual(summary.answers, [{ question: "Qual seu interesse?", answer: "Estou comparando imóveis." }]);
});

test("Google conserva e apresenta perguntas adicionais recebidas, email e texto livre", () => {
  const lead = parseGoogleAdsLead({ lead_id: "synthetic", campaign_id: "123", google_key: "never-save", gcl_id: "never-save", user_column_data: [
    { column_id: "FULL_NAME", string_value: "Cliente sintético" },
    { column_id: "PHONE_NUMBER", string_value: "5512999990000" },
    { column_id: "EMAIL", string_value: "pessoa_teste@example.test" },
    { column_id: "NEW_QUESTION", column_name: "Como pretende pagar?", string_value: "Recursos próprios e financiamento" },
    { column_id: "CUSTOM_9", column_name: "Preferência", string_value: "2 quartos\ncom varanda: ampla" },
    { column_id: "PRICE_RANGE", string_value: "Até R$ 700 mil" },
    { column_id: "GCLID", string_value: "never-save" },
    { column_id: "EMPTY", string_value: "" },
  ] });
  const summary = getLeadFormSummary(lead.sourcePage, lead.notes)!;
  assert.equal(summary.source, "Google Ads");
  assert.deepEqual(summary.answers, [
    { question: "E-mail", answer: "pessoa_teste@example.test" },
    { question: "Como pretende pagar?", answer: "Recursos próprios e financiamento" },
    { question: "Preferência", answer: "2 quartos com varanda: ampla" },
    { question: "Faixa de valor", answer: "Até R$ 700 mil" },
  ]);
  assert.ok(!lead.notes.includes("never-save"));
});

test("Meta mantém múltiplas escolhas e cada envio tem seu próprio resumo", () => {
  const event = { id: "123", formId: "456", pageId: "789" };
  const lead = parseMetaLead({ id: "123", form_id: "456", created_time: "2026-12-04T10:00:00Z", field_data: [
    { name: "full_name", values: ["Cliente sintético"] },
    { name: "phone_number", values: ["5512999990000"] },
    { name: "forma_de_pagamento", values: ["Recursos próprios", "Financiamento"] },
  ] }, event, { label: "Portal", propertyCode: "GERAL" });
  assert.deepEqual(getLeadFormSummary(lead.sourcePage, lead.notes)?.answers, [
    { question: "Forma de pagamento", answer: "Recursos próprios; Financiamento" },
  ]);
  assert.deepEqual(getLeadFormSummary(meta, "Campanha/formulário: Pátio")?.answers, []);
});
