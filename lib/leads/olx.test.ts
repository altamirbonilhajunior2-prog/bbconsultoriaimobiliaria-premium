import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "../../generated/prisma/client";
import { handleOlxLead, parseOlxLead, saveOlxLead, validOlxAuthorization } from "./olx";
import { getLeadFormSummary } from "./form-summary";

const key = "unit-test-only-secret";
const authorization = `Basic ${Buffer.from(`vivareal:${key}`).toString("base64")}`;
const payload = () => ({
  originLeadId: "synthetic-olx-1", clientListingId: "BBA023", originListingId: "123456",
  name: "Contato sintético", email: "teste@example.test", ddd: "12", phone: "999990000",
  message: "Quero saber mais.\nTenho interesse: apartamento mobiliado.",
  leadOrigin: "Grupo OLX", timestamp: "2026-12-14T12:00:00Z",
  extraData: { leadType: "CONTACT_FORM", leadCerto: false },
});
const request = (body: unknown, auth = authorization) => new Request("https://portal.example/api/olx-leads", {
  method: "POST", headers: { authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify(body),
});

test("auth requires the provider key and vivareal username before reading/storing contacts", async () => {
  let writes = 0;
  const save = async () => { writes++; };
  assert.equal(validOlxAuthorization(authorization, key), true);
  assert.equal((await handleOlxLead(request(payload()), { key: undefined, save })).status, 503);
  for (const auth of ["", "Bearer bad", "Basic abc???", `Basic ${Buffer.from(`other:${key}`).toString("base64")}`, `Basic ${Buffer.from("vivareal:wrong").toString("base64")}`]) {
    assert.equal((await handleOlxLead(request(payload(), auth), { key, save })).status, 401);
  }
  assert.equal(writes, 0);
});

test("maps reference, contact, original date and complete multiline message to the CRM summary", () => {
  const lead = parseOlxLead({ ...payload(), transactionType: "SELL", private_unneeded_data: "must-not-store" });
  assert.equal(lead.propertyCode, "BBA023");
  assert.equal(lead.phone, "5512999990000");
  assert.equal(lead.submittedAt?.toISOString(), "2026-12-14T12:00:00.000Z");
  assert.match(lead.sourcePage, /^\/grupo-olx\/leads\/[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(lead).includes("must-not-store"));
  const summary = getLeadFormSummary(lead.sourcePage, lead.notes)!;
  assert.equal(summary.source, "Grupo OLX");
  assert.ok(summary.answers.some(x => x.question === "E-mail" && x.answer === "teste@example.test"));
  assert.ok(summary.answers.some(x => x.question === "Mensagem" && x.answer === payload().message));
  assert.ok(!summary.answers.some(x => /origin.*Id/i.test(x.question)));
});

test("accepts legacy/full phone and email-only contacts without inventing a phone", () => {
  assert.equal(parseOlxLead({ ...payload(), phone: undefined, ddd: undefined, phoneNumber: "(12) 99999-0000" }).phone, "5512999990000");
  assert.equal(parseOlxLead({ ...payload(), phone: "+55 (12) 99999-0000" }).phone, "5512999990000");
  assert.equal(parseOlxLead({ ...payload(), phone: undefined, ddd: undefined }).phone, "");
});

test("rejects missing/malformed IDs, references, contacts and timestamps without truncating them", () => {
  for (const change of [ { originLeadId: "" }, { originLeadId: "x".repeat(257) }, { name: "" },
    { clientListingId: "" }, { clientListingId: "BBA023\nBBA024" }, { clientListingId: "x".repeat(31) },
    { phone: "invalid" }, { email: "bad@" }, { phone: "", email: "" }, { timestamp: "invalid" }, { timestamp: "2026-99-99T00:00:00Z" },
  ]) assert.throws(() => parseOlxLead({ ...payload(), ...change }));
});

test("finance inquiries without a listing remain general; no fake property reference", () => {
  assert.equal(parseOlxLead({ ...payload(), clientListingId: undefined, leadOrigin: "MCMV_OLX" }).propertyCode, "GERAL");
  assert.equal(parseOlxLead({ ...payload(), clientListingId: "", extraData: { leadType: "LEAD_FINANCING" } }).propertyCode, "GERAL");
});

test("clicks and similar listings are identified without implying messages or visits happened", () => {
  for (const leadType of ["CLICK_WHATSAPP", "PHONE_VIEW", "CLICK_SCHEDULE", "VISIT_REQUEST"]) {
    const lead = parseOlxLead({ ...payload(), extraData: { leadType, leadCerto: true } });
    assert.match(lead.notes, /não confirma|aguarda confirmação/);
    assert.match(lead.notes, /Imóvel semelhante/);
  }
});

test("bad JSON, oversized bodies and storage failures are never acknowledged as saved", async () => {
  const dep = { key, save: async () => { throw new Error("storage unavailable"); } };
  for (const body of [null, [], {}, { ...payload(), originLeadId: null }]) assert.equal((await handleOlxLead(request(body), dep)).status, 400);
  assert.equal((await handleOlxLead(new Request("https://portal.example", { method: "POST", headers: { authorization }, body: "{" }), dep)).status, 400);
  assert.equal((await handleOlxLead(request({ ...payload(), large: "x".repeat(66000) }), dep)).status, 413);
  assert.equal((await handleOlxLead(request(payload()), dep)).status, 503);
});

function databaseMock(propertyFound = true) {
  const rows = new Map<string, { id: number; data: Record<string, unknown> }>();
  let queue: Promise<unknown> = Promise.resolve();
  const tx = {
    $executeRaw: async (sql: TemplateStringsArray) => { assert.match(sql.join(""), /pg_advisory_xact_lock\(2026093001\)/); return 1; },
    portalLead: {
      findFirst: async ({ where }: { where: { sourcePage: string } }) => rows.get(where.sourcePage) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: rows.size + 1, data }; rows.set(String(data.sourcePage), row); return row;
      },
      update: () => { throw new Error("Must not modify existing leads"); },
    },
    client: { update: () => { throw new Error("Must not modify existing clients"); }, create: () => { throw new Error("Must not create duplicate client records"); } },
    property: { findUnique: async ({ where }: { where: { code: string } }) => { assert.equal(where.code, "BBA023"); return propertyFound ? { id: 23, title: "Apartamento Urbanova" } : null; } },
    agent: { findMany: async () => [{ id: 8, portalLeads: [{ createdAt: new Date() }] }, { id: 3, portalLeads: [] }] },
  };
  const prisma = { $transaction: (run: (tx: unknown) => Promise<unknown>) => {
    const result = queue.then(() => run(tx)); queue = result.catch(() => {}); return result;
  } } as unknown as PrismaClient;
  return { prisma, rows };
}

test("concurrent redeliveries create once, preserve history/stage and different inquiries remain separate", async () => {
  const { prisma, rows } = databaseMock();
  const lead = parseOlxLead(payload());
  const results = await Promise.all([saveOlxLead(prisma, lead), saveOlxLead(prisma, lead)]);
  assert.deepEqual(results.map(x => x.created), [true, false]);
  const stored = rows.get(lead.sourcePage)!.data;
  assert.equal(stored.propertyId, 23);
  assert.equal(stored.propertyCode, "BBA023");
  assert.equal(stored.agentId, 3);
  assert.equal(stored.status, "NOVO");
  assert.equal(stored.clientId, undefined);
  assert.equal(stored.contactedAt, undefined);
  assert.equal(stored.advertisingConsentId, undefined);
  stored.notes = "Atendimento registrado pelo corretor";
  stored.status = "CONTATADO";
  await saveOlxLead(prisma, lead);
  assert.equal(stored.notes, "Atendimento registrado pelo corretor");
  assert.equal(stored.status, "CONTATADO");
  const response = await handleOlxLead(request({ ...payload(), originLeadId: "synthetic-2" }), { key, save: l => saveOlxLead(prisma, l) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {});
  assert.equal(rows.size, 2);
});

test("delayed inquiry retains unknown reference instead of losing the lead or linking another property", async () => {
  const { prisma, rows } = databaseMock(false);
  const lead = parseOlxLead(payload());
  await saveOlxLead(prisma, lead);
  const data = rows.get(lead.sourcePage)!.data;
  assert.equal(data.propertyId, null);
  assert.equal(data.propertyCode, "BBA023");
  assert.match(String(data.notes), /Referência não localizada/);
});
