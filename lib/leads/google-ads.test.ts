import test from "node:test";
import assert from "node:assert/strict";
import { handleGoogleAdsLead, parseGoogleAdsLead, saveGoogleAdsLead } from "./google-ads";
import type { PrismaClient } from "../../generated/prisma/client";

const payload = () => ({
  google_key: "unit-test-only-key", lead_id: "lead-1", form_id: 434873050500,
  campaign_id: "12345678901", gcl_id: "must-not-be-persisted",
  user_column_data: [
    { column_id: "FULL_NAME", string_value: "Cliente de teste" },
    { column_id: "PHONE_NUMBER", string_value: "+5512999999999" },
    { column_id: "PROPERTY_TYPE", string_value: "Apartamento" },
    { column_id: "PRICE_RANGE", string_value: "Até R$ 750 mil" },
    { column_id: "CUSTOM_0", column_name: "Cidade preferida", string_value: "SJC" },
  ],
});
const request = (body: unknown) => new Request("https://portal.example/api/google-ads-leads", {
  method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" },
});

test("webhook rejects missing configuration, wrong keys, and invalid payloads before storage", async () => {
  let writes = 0;
  const save = async () => { writes++; };
  assert.equal((await handleGoogleAdsLead(request(payload()), { key: undefined, save })).status, 503);
  assert.equal((await handleGoogleAdsLead(request({ ...payload(), google_key: "wrong" }), { key: "unit-test-only-key", save })).status, 401);
  for (const body of [null, [], {}, { ...payload(), lead_id: "" },
    { ...payload(), user_column_data: [] }, { ...payload(), is_test: "false" }]) {
    const response = await handleGoogleAdsLead(request(body), { key: "unit-test-only-key", save });
    assert.ok([400, 401].includes(response.status));
  }
  assert.equal(writes, 0);
});

test("webhook limits bodies, rejects malformed JSON and retries a storage failure", async () => {
  const dependencies = { key: "unit-test-only-key", save: async () => { throw new Error("db down"); } };
  assert.equal((await handleGoogleAdsLead(new Request("https://portal.example", { method: "POST", body: "{" }), dependencies)).status, 400);
  assert.equal((await handleGoogleAdsLead(request({ ...payload(), oversized: "x".repeat(66000) }), dependencies)).status, 413);
  assert.equal((await handleGoogleAdsLead(request(payload()), dependencies)).status, 503);
});

test("Google form payload maps contact and preferences without fabricating portal ad consent", async () => {
  let saved: ReturnType<typeof parseGoogleAdsLead> | undefined;
  const response = await handleGoogleAdsLead(request({ ...payload(), new_google_field: "ignored" }), {
    key: "unit-test-only-key", save: async lead => { saved = lead; },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {});
  assert.equal(saved?.phone, "5512999999999");
  assert.equal(saved?.name, "Cliente de teste");
  assert.match(saved!.notes, /Tipo de imóvel: Apartamento/);
  assert.match(saved!.notes, /Faixa de valor: Até R\$ 750 mil/);
  assert.match(saved!.notes, /Cidade preferida: SJC/);
  assert.match(saved!.notes, /campaign_id: 12345678901/);
  assert.match(saved!.sourcePage, /^\/google-ads\/formularios\/[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(saved).includes("must-not-be-persisted"), false);
});

test("retries and concurrent deliveries dedupe by Google lead ID, not phone or editable notes", async () => {
  const records = new Map<string, { id: number; data: Record<string, unknown> }>();
  let locks = 0;
  let agentReads = 0;
  const tx = {
    $executeRaw: async (sql: TemplateStringsArray) => { assert.match(sql.join(""), /pg_advisory_xact_lock/); locks++; return 1; },
    portalLead: {
      findFirst: async ({ where }: { where: { sourcePage: string } }) => records.get(where.sourcePage) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: records.size + 1, data }; records.set(data.sourcePage as string, row); return row;
      },
    },
    agent: { findMany: async () => { agentReads++; return [{ id: 8, portalLeads: [{ createdAt: new Date() }] }, { id: 3, portalLeads: [] }]; } },
  };
  let queue: Promise<unknown> = Promise.resolve();
  const prisma = { $transaction: (run: (tx: unknown) => Promise<unknown>) => {
    const result = queue.then(() => run(tx)); queue = result.catch(() => {}); return result;
  } } as unknown as PrismaClient;
  const lead = parseGoogleAdsLead(payload());
  const result = await Promise.all([saveGoogleAdsLead(prisma, lead), saveGoogleAdsLead(prisma, lead)]);
  assert.deepEqual(result.map(x => x.created), [true, false]);
  assert.equal(records.size, 1);
  const first = records.get(lead.sourcePage)!;
  assert.equal(first.data.agentId, 3);
  assert.equal(first.data.status, "NOVO");
  assert.equal(first.data.gclid, undefined);
  assert.equal(first.data.advertisingConsentId, undefined);
  first.data.notes = "Observações editadas no CRM";
  await saveGoogleAdsLead(prisma, lead);
  assert.equal(records.size, 1);
  await saveGoogleAdsLead(prisma, parseGoogleAdsLead({ ...payload(), lead_id: "lead-2" }));
  assert.equal(records.size, 2);
  const googleTest = parseGoogleAdsLead({ ...payload(), lead_id: "google-test-3", is_test: true });
  await saveGoogleAdsLead(prisma, googleTest);
  const storedTest = records.get(googleTest.sourcePage)!.data;
  assert.equal(storedTest.status, "ENCERRADO");
  assert.equal(storedTest.agentId, null);
  assert.match(String(storedTest.name), /TESTE GOOGLE ADS/);
  assert.equal(agentReads, 2);
  assert.equal(locks, 5);
});
