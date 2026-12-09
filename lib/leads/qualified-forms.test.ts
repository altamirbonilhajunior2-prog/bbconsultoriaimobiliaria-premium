import test from "node:test";
import assert from "node:assert/strict";
import { metaConfig, metaEvents, parseMetaLead } from "./meta";

const env = {
  META_LEADS_PAGE_ID: "123", META_LEADS_PAGE_TOKEN: "test-token",
  META_LEADS_APP_SECRET: "test-secret", META_LEADS_VERIFY_TOKEN: "test-verifier",
  META_LEADS_FORMS: JSON.stringify({
    "456": { label: "Jaguary", propertyCode: "BBC062" },
    "789": { label: "Portal", propertyCode: "GERAL" },
    "800": { label: "Pátio", propertyCode: "BBA002" },
  }),
  META_BELLE_MONT_FORM_ID: "900", META_BELLE_MONT_QUALIFIED_FORM_ID: "901",
  META_ALTA_VISTA_FORM_ID: "902", META_ALTA_VISTA_UPDATED_FORM_ID: "903",
};
const additions = {
  META_PORTAL_QUALIFIED_FORM_ID: "1000",
  META_PATIO_QUALIFIED_FORM_ID: "1001",
  META_ALTA_VISTA_QUALIFIED_FORM_ID: "1002",
};

test("Novos formulários preservam todos os vínculos antigos e ignoram IDs inválidos ou repetidos", () => {
  const original = metaConfig(env)!;
  const updated = metaConfig({ ...env, ...additions })!;
  for (const [id, form] of Object.entries(original.forms)) assert.deepEqual(updated.forms[id], form);
  assert.equal(Object.keys(updated.forms).length, Object.keys(original.forms).length + 3);
  for (const key of Object.keys(additions)) {
    for (const value of ["", "invalid", "456", "900", "902"]) {
      assert.deepEqual(metaConfig({ ...env, [key]: value })!.forms, original.forms);
    }
  }
  assert.equal(metaConfig(additions), null);
});

test("Novos formulários encaminham ao imóvel correto e conservam todas as respostas de qualificação", () => {
  const config = metaConfig({ ...env, ...additions })!;
  for (const [formId, propertyCode] of [["1000", "GERAL"], ["1001", "BBA002"], ["1002", "BBA109"]]) {
    const event = { id: `99${formId}`, formId, pageId: "123" };
    const events = metaEvents({ object: "page", entry: [{ id: "123", changes: [{ field: "leadgen", value: {
      leadgen_id: event.id, form_id: formId, page_id: "123",
    } }] }] }, config);
    assert.deepEqual(events, [event]);
    const lead = parseMetaLead({ id: event.id, form_id: formId, created_time: "2026-12-09T19:00:00Z", field_data: [
      { name: "full_name", values: ["<test lead: dummy data for full_name>"] },
      { name: "phone_number", values: ["<test lead: dummy data for phone_number>"] },
      { name: "você_procura_um_imóvel_para_morar_ou_investir?", values: ["Moradia"] },
      { name: "em_que_momento_está_sua_busca?", values: ["Estou me planejando para os próximos meses"] },
      { name: "qual_tipo_de_imóvel_e_em_qual_cidade_ou_bairro_você_procura?", values: ["Apartamento no Urbanova"] },
      { name: "quantos_dormitórios_e_qual_metragem_aproximada_você_procura?", values: ["3 dormitórios, 158 m²"] },
    ] }, event, config.forms[formId]);
    assert.equal(lead.propertyCode, propertyCode);
    assert.equal(lead.test, true);
    for (const answer of ["Moradia", "Estou me planejando para os próximos meses", "Apartamento no Urbanova", "3 dormitórios, 158 m²"]) assert.ok(lead.notes.includes(answer));
  }
});
