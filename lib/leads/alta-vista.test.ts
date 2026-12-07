import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "../../generated/prisma/client";
import { metaConfig, metaEvents, parseMetaLead, saveMetaLead } from "./meta";
import { parseGoogleAdsLead, saveGoogleAdsLead } from "./google-ads";
import { getLeadFormSummary } from "./form-summary";

const env = {
  META_LEADS_PAGE_ID: "123", META_LEADS_PAGE_TOKEN: "test-token", META_LEADS_APP_SECRET: "test-secret",
  META_LEADS_VERIFY_TOKEN: "test-verifier", META_LEADS_FORMS: JSON.stringify({ "456": { label: "Jaguary", propertyCode: "BBC062" } }),
  META_BELLE_MONT_FORM_ID: "999", META_BELLE_MONT_QUALIFIED_FORM_ID: "1000",
};

test("Alta Vista form is opt-in and preserves every existing Meta mapping", () => {
  const original = metaConfig(env)!;
  const config = metaConfig({ ...env, META_ALTA_VISTA_FORM_ID: "1001" })!;
  for (const id of Object.keys(original.forms)) assert.deepEqual(config.forms[id], original.forms[id]);
  assert.equal(config.forms["1001"].propertyCode, "BBA109");
  for (const id of ["456", "999", "1000", "invalid", ""]) {
    assert.deepEqual(metaConfig({ ...env, META_ALTA_VISTA_FORM_ID: id })!.forms, original.forms);
  }
});

test("updated Alta Vista form accepts new and in-flight old leads without replacing other mappings", () => {
  const originalEnv = { ...env, META_ALTA_VISTA_FORM_ID: "1001" };
  const original = metaConfig(originalEnv)!;
  const config = metaConfig({ ...originalEnv, META_ALTA_VISTA_UPDATED_FORM_ID: "1002" })!;
  for (const id of Object.keys(original.forms)) assert.deepEqual(config.forms[id], original.forms[id]);
  assert.deepEqual(config.forms["1002"], original.forms["1001"]);
  const events = metaEvents({ object: "page", entry: [{ id: "123", changes: ["1001", "1002", "1003"].map((formId, index) => ({
    field: "leadgen", value: { form_id: formId, page_id: "123", leadgen_id: String(700 + index) },
  })) }] }, config);
  assert.deepEqual(events.map(event => event.formId), ["1001", "1002"]);
  for (const id of ["456", "999", "1000", "1001", "invalid", ""]) {
    assert.deepEqual(metaConfig({ ...originalEnv, META_ALTA_VISTA_UPDATED_FORM_ID: id })!.forms, original.forms);
  }
});

test("both Alta Vista channels link BBA109, preserve answers and deduplicate without touching history", async () => {
  const rows = new Map<string, Record<string, unknown>>();
  let available = true;
  const tx = {
    $executeRaw: async () => 1,
    portalLead: {
      findFirst: async ({ where }: { where: { sourcePage: string } }) => rows.get(where.sourcePage),
      create: async ({ data }: { data: Record<string, unknown> }) => { const row = { ...data, id: rows.size + 1 }; rows.set(String(data.sourcePage), row); return row; },
    },
    property: { findUnique: async ({ where }: { where: { code: string } }) => { assert.equal(where.code, "BBA109"); return available ? { id: 109, title: "Alta Vista no Urbanova" } : null; } },
    agent: { findMany: async () => { throw new Error("Test leads must not be assigned"); } },
  };
  const prisma = { $transaction: async (run: (tx: unknown) => Promise<unknown>) => run(tx) } as unknown as PrismaClient;
  const googlePayload = { lead_id: "alta-test", is_test: true, user_column_data: [
    { column_id: "FULL_NAME", string_value: "Teste" }, { column_id: "PHONE_NUMBER", string_value: "5512999990000" },
    { column_id: "CUSTOM_0", column_name: "Objetivo", string_value: "Moradia" },
    { column_id: "CUSTOM_1", column_name: "Próximo passo", string_value: "Agendar visita" },
  ] };
  const google = parseGoogleAdsLead(googlePayload);
  const previousTest = { id: 100, notes: "Previous generic test" };
  rows.set(google.sourcePage, previousTest);
  await saveGoogleAdsLead(prisma, google, undefined, "BBA109");
  const config = metaConfig({ ...env, META_ALTA_VISTA_FORM_ID: "1001" })!;
  const event = { id: "777", pageId: "123", formId: "1001" };
  const meta = parseMetaLead({ id: event.id, form_id: event.formId, created_time: "2026-12-04T20:00:00Z", field_data: [
    { name: "nome_completo", values: ["<test lead: dummy data for nome_completo>"] },
    { name: "telefone", values: ["<test lead: dummy data for telefone>"] },
    { name: "objetivo", values: ["Moradia"] }, { name: "próximo_passo", values: ["Agendar visita"] },
  ] }, event, config.forms[event.formId]);
  await saveMetaLead(prisma, meta);
  for (const lead of [google, meta]) {
    const saved = rows.get(lead === google ? `${lead.sourcePage}/test/BBA109` : lead.sourcePage)!;
    assert.equal(saved.propertyId, 109); assert.equal(saved.propertyCode, "BBA109");
    assert.equal(saved.propertyTitle, "Alta Vista no Urbanova"); assert.equal(saved.status, "ENCERRADO"); assert.equal(saved.agentId, null);
    assert.deepEqual(getLeadFormSummary(lead.sourcePage, lead.notes)?.answers.map(a => a.answer), ["Moradia", "Agendar visita"]);
    saved.notes = "Histórico preservado";
  }
  assert.equal((await saveGoogleAdsLead(prisma, google, undefined, "BBA109")).created, false);
  assert.equal((await saveMetaLead(prisma, meta)).created, false);
  assert.equal(rows.get(google.sourcePage), previousTest);
  assert.equal(previousTest.notes, "Previous generic test");
  rows.delete(google.sourcePage);
  assert.equal(rows.size, 2);
  for (const saved of rows.values()) assert.equal(saved.notes, "Histórico preservado");
  available = false;
  await assert.rejects(saveGoogleAdsLead(prisma, parseGoogleAdsLead({ ...googlePayload, lead_id: "unavailable" }), undefined, "BBA109"), /Mapped property unavailable/);
  assert.equal(rows.size, 2);
});
