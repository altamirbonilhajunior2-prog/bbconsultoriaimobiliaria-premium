import test from "node:test";
import assert from "node:assert/strict";
import { welcomeConfig, welcomeEligibility, normalizePhone, wantsHuman, wantsStop, monthStart, JAGUARY_FORM } from "./policy";
import { inboundText } from "./inbound";
import { sendLeadMessage } from "./send";
import { PORTAL_LEAD_CONSENT_TEXT, PORTAL_LEAD_CONSENT_VERSION } from "../leads/consent";
const now = new Date("2026-12-03T15:00:00Z");
const config = welcomeConfig({ IRIS_LEADS_ENABLED: "true", IRIS_LEADS_STARTED_AT: "2026-12-03T14:00:00Z", IRIS_LEADS_PHONE_NUMBER_ID: "123456", IRIS_LEADS_TEMPLATE: "bb_iris_boas_vindas_v1" })!;
const lead = { name: "Pessoa sintética", phone: "(12) 99999-0001", notes: null, status: "NOVO", propertyCode: "GERAL", sourcePage: "/contato", createdAt: now, consentedAt: now, consentVersion: PORTAL_LEAD_CONSENT_VERSION, consentText: PORTAL_LEAD_CONSENT_TEXT };
test("disabled/malformed configuration never enables sending", () => {
  assert.equal(welcomeConfig({}), null);
  assert.equal(welcomeConfig({ IRIS_LEADS_ENABLED: "true" }), null);
  assert.equal(config.maxGreetings, 100);
  assert.equal(config.maxReplies, 1000);
});
test("eligibility requires explicit reviewed consent and fresh submission", () => {
  assert.equal(welcomeEligibility(lead, config, now), PORTAL_LEAD_CONSENT_TEXT);
  for (const change of [{ status: "CONTATADO" }, { name: "TESTE META" }, { propertyCode: "BBC062" }, { notes: `form_id: ${JAGUARY_FORM}` },
    { notes: "Campanha Jaguary" }, { consentText: "Contato genérico" }, { phone: "00000000" }, { consentedAt: new Date("2026-12-02T12:00:00Z") },
    { consentedAt: new Date("2026-12-04T12:00:00Z") }, { createdAt: new Date("2026-12-02T12:00:00Z") }]) assert.equal(welcomeEligibility({ ...lead, ...change }, config, now), null);
  const meta = { ...lead, sourcePage: "/meta-ads/formularios/hash", notes: "form_id: 456", consentVersion: "meta" };
  assert.equal(welcomeEligibility(meta, config, now), null);
  assert.equal(welcomeEligibility(meta, { ...config, forms: { "meta:456": PORTAL_LEAD_CONSENT_TEXT } }, now), PORTAL_LEAD_CONSENT_TEXT);
  const google = { ...meta, sourcePage: "/google-ads/formularios/hash" };
  const allowedGoogle = { ...config, forms: { "google:456": PORTAL_LEAD_CONSENT_TEXT } };
  assert.equal(welcomeEligibility(google, allowedGoogle, now), null);
  assert.equal(welcomeEligibility({ ...google, notes: `${google.notes}\nEnvio original do formulário: ${now.toISOString()}` }, allowedGoogle, now), PORTAL_LEAD_CONSENT_TEXT);
});
test("phone formats, cancellation, handoff and quick reply parsing", () => {
  assert.equal(normalizePhone("(12) 99999-0001"), "5512999990001");
  assert.equal(normalizePhone("+55 12 99999-0001"), "5512999990001");
  for (const text of ["SAIR", "parar!", "Não quero receber mensagens", "Não me envie mensagens", "Remova meu número"]) assert.ok(wantsStop(text), text);
  assert.ok(!wantsStop("Quero comprar um apartamento"));
  for (const text of ["Falar com corretor", "Gostaria de falar com uma pessoa", "BBC062", "Jaguary"]) assert.ok(wantsHuman(text), text);
  assert.equal(inboundText({ type: "button", button: { text: "Comprar" } }), "Comprar");
  assert.equal(inboundText({ type: "interactive", interactive: { button_reply: { title: "Alugar" } } }), "Alugar");
  assert.equal(monthStart(new Date("2027-01-01T02:00:00Z")).toISOString(), "2026-12-01T03:00:00.000Z");
});
test("welcome sends approved template parameters, quick replies and trace ID", async () => {
  const previous = process.env.WHATSAPP_ACCESS_TOKEN;
  process.env.WHATSAPP_ACCESS_TOKEN = "synthetic-token";
  try {
    const id = await sendLeadMessage(config, "5512999990001", "WELCOME", "Olá, Pessoa! Bem-vinda", "synthetic-id", async (url, options) => {
      assert.equal(String(url), "https://graph.facebook.com/v26.0/123456/messages");
      const body = JSON.parse(String(options?.body));
      assert.equal(body.type, "template");
      assert.equal(body.template.name, config.template);
      assert.equal(body.template.components[0].parameters[0].text, "Pessoa");
      assert.equal(body.template.components.length, 4);
      assert.equal(body.biz_opaque_callback_data, "synthetic-id");
      return Response.json({ messages: [{ id: "wamid.test" }] });
    });
    assert.equal(id, "wamid.test");
  } finally { if (previous === undefined) delete process.env.WHATSAPP_ACCESS_TOKEN; else process.env.WHATSAPP_ACCESS_TOKEN = previous; }
});
