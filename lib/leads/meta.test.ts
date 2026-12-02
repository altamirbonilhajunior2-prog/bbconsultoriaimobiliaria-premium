import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client";
import { handleMetaLead, metaConfig, metaEvents, metaSource, parseMetaLead, retrieveMetaLead, saveMetaLead, verifyMetaWebhook, type MetaConfig, type MetaEvent } from "./meta";

const config: MetaConfig = { pageId: "123", token: "test-only-page-token", secret: "test-only-secret", verifyToken: "test-only-verifier", forms: { "456": { label: "Jaguary", propertyCode: "BBC062" }, "789": { label: "Portal", propertyCode: "GERAL" } } };
const event: MetaEvent = { id: "1001", formId: "456", pageId: "123" };
const payload = (events = [event]) => ({ object: "page", entry: [{ id: "123", changes: events.map(e => ({ field: "leadgen", value: { leadgen_id: e.id, form_id: e.formId, page_id: e.pageId } })) }] });
const raw = (e = event) => ({ id: e.id, form_id: e.formId, created_time: "2026-12-02T14:00:00+0000", campaign_id: "222", field_data: [
  { name: "full_name", values: ["Cliente sintético"] }, { name: "phone_number", values: ["+55 (12) 99999-0000"] },
  { name: "email", values: ["test@example.test"] }, { name: "preferência_de_imóvel", values: ["Apartamento em SJC"] },
] });
const request = (body: unknown, valid = true) => { const json = JSON.stringify(body); return new Request("https://portal.test/api/meta-ads-leads", { method: "POST", body: json, headers: { "x-hub-signature-256": "sha256=" + createHmac("sha256", valid ? config.secret : "wrong").update(json).digest("hex") } }); };
const dependencies = () => ({ config, enabled: true, exists: async () => false, retrieve: async (e: MetaEvent) => parseMetaLead(raw(e), e, config.forms[e.formId]), save: async () => undefined });

test("Meta exige configuração, ativação, assinatura íntegra e desafio correto", async () => {
  let calls = 0;
  const deps = { ...dependencies(), save: async () => { calls++; } };
  assert.equal(metaConfig({}), null);
  assert.equal((await handleMetaLead(request(payload()), { ...deps, config: null })).status, 503);
  assert.equal((await handleMetaLead(request(payload()), { ...deps, enabled: false })).status, 503);
  assert.equal((await handleMetaLead(request(payload(), false), deps)).status, 401);
  assert.equal((await handleMetaLead(request(null), deps)).status, 400);
  assert.equal((await handleMetaLead(request({ oversized: "x".repeat(262145) }), deps)).status, 413);
  assert.equal(calls, 0);
  const challenge = new Request("https://portal.test/?hub.mode=subscribe&hub.verify_token=test-only-verifier&hub.challenge=12345");
  assert.equal(await verifyMetaWebhook(challenge, config.verifyToken).text(), "12345");
  assert.equal(verifyMetaWebhook(challenge, "wrong").status, 403);
  assert.equal(verifyMetaWebhook(challenge, undefined).status, 503);
});
test("Meta filtra página e formulários, sem interferir em outras assinaturas", () => {
  assert.deepEqual(metaEvents(payload([event,event]), config), [event]);
  assert.deepEqual(metaEvents(payload([{ ...event, formId: "999" }]), config), []);
  assert.deepEqual(metaEvents({ object: "page", entry: [{ id: "999", changes: [] }] }, config), []);
  assert.throws(() => metaEvents(payload([{ ...event, pageId: "999" }]), config));
  assert.throws(() => parseMetaLead(raw({ ...event, formId: "789" }), event, config.forms["456"]));
});
test("Meta conserva origem, preferências e imóvel correto sem inventar consentimento", () => {
  const lead = parseMetaLead(raw(), event, config.forms["456"]);
  assert.equal(lead.phone, "5512999990000"); assert.equal(lead.propertyCode, "BBC062");
  assert.match(lead.notes, /Jaguary/); assert.match(lead.notes, /Apartamento em SJC/); assert.match(lead.notes, /test@example.test/);
  const portal = { ...event, id: "1002", formId: "789" };
  assert.equal(parseMetaLead(raw(portal), portal, config.forms["789"]).propertyCode, "GERAL");
  assert.notEqual(metaSource(event), metaSource(portal));
  assert.equal(lead.test, false); // Organic leads without ad IDs are still real contacts.
  const dummy = raw(); dummy.field_data[0].values = ["<test lead: dummy data for full_name>"]; dummy.field_data[1].values = ["<test lead: dummy data for phone_number>"];
  assert.equal(parseMetaLead(dummy, event, config.forms["456"]).test, true);
});
test("Meta busca só no Graph API e mantém credenciais fora do URL e das respostas", async () => {
  const fetcher = (async (url: URL, options: RequestInit) => {
    assert.equal(url.hostname, "graph.facebook.com"); assert.equal(url.pathname, "/v27.0/1001");
    assert.equal(url.searchParams.has("access_token"), false);
    assert.equal((options.headers as Record<string,string>).Authorization, "Bearer " + config.token);
    assert.equal(options.redirect, "error");
    return Response.json(raw());
  }) as typeof fetch;
  assert.equal((await retrieveMetaLead(event, config, fetcher)).name, "Cliente sintético");
  await assert.rejects(retrieveMetaLead(event, config, (async () => new Response("denied", { status: 403 })) as typeof fetch));
});

test("Formulário Pátio aceita campos em português e distingue o teste oficial de clientes reais", async () => {
  const form = { label: "Pátio SJC", propertyCode: "BBA002" };
  const data = raw();
  data.field_data[0].name = "nome_completo";
  data.field_data[1].name = "telefone";
  const lead = parseMetaLead(data, event, form);
  assert.equal(lead.name, "Cliente sintético");
  assert.equal(lead.phone, "5512999990000");
  assert.equal(lead.propertyCode, "BBA002");
  assert.equal(lead.test, false);
  assert.doesNotMatch(lead.notes, /nome completo:|telefone:/);
  const deps = { ...dependencies(), retrieve: async () => parseMetaLead(data, event, form) };
  assert.equal((await handleMetaLead(request(payload()), deps)).status, 200);
  data.field_data[1].values = ["<test lead: dummy data for telefone>"];
  assert.throws(() => parseMetaLead(data, event, form), /Name and phone required/);
  data.field_data[0].values = ["<test lead: dummy data for nome_completo>"];
  const dummy = parseMetaLead(data, event, form);
  assert.equal(dummy.test, true);
  assert.equal(dummy.phone, "00000000");
  assert.equal(dummy.name, "TESTE META ADS - NÃO É CLIENTE");
  assert.equal((await handleMetaLead(request(payload()), { ...deps, testOnly: true })).status, 200);
});
test("Meta repete falhas sem confirmar perda de contato e pula entregas concluídas", async () => {
  const saved = new Set<string>(); let fetches = 0; let fail = true;
  const second = { ...event, id: "1002", formId: "789" };
  const deps = { ...dependencies(), exists: async (source: string) => saved.has(source), retrieve: async (e: MetaEvent) => { fetches++; return parseMetaLead(raw(e), e, config.forms[e.formId]); }, save: async (lead: ReturnType<typeof parseMetaLead>) => { if (lead.propertyCode === "GERAL" && fail) throw new Error("temporary"); saved.add(lead.sourcePage); } };
  assert.equal((await handleMetaLead(request(payload([event, second])), deps)).status, 503);
  assert.equal(saved.size, 1); fail = false;
  assert.equal((await handleMetaLead(request(payload([event, second])), deps)).status, 200);
  assert.equal(saved.size, 2); assert.equal(fetches, 3);
});
test("Meta grava uma vez por lead, vincula Jaguary e não altera clientes nem atendimento IA", async () => {
  const rows = new Map<string, {id: number; data: Record<string, unknown>}>();
  const tx = {
    $executeRaw: async (sql: TemplateStringsArray) => { assert.match(sql.join(""), /pg_advisory_xact_lock/); return 1; },
    portalLead: { findFirst: async ({where}: {where:{sourcePage:string}}) => rows.get(where.sourcePage) || null, create: async ({data}: {data:Record<string,unknown>}) => { const row = {id: rows.size+1,data}; rows.set(String(data.sourcePage),row); return row; } },
    property: { findUnique: async ({where}: {where:{code:string}}) => { assert.equal(where.code,"BBC062"); return {id:62,title:"Casa Jaguary"}; } },
    agent: { findMany: async () => [{ id: 3, portalLeads: [] }] },
  };
  let queue: Promise<unknown> = Promise.resolve();
  const prisma = { $transaction: (run: (tx:unknown)=>Promise<unknown>) => { const result = queue.then(()=>run(tx)); queue=result.catch(()=>{}); return result; } } as unknown as PrismaClient;
  const lead = parseMetaLead(raw(),event,config.forms["456"]);
  const results = await Promise.all([saveMetaLead(prisma,lead),saveMetaLead(prisma,lead)]);
  assert.deepEqual(results.map(r=>r.created),[true,false]); assert.equal(rows.size,1);
  const data = rows.get(lead.sourcePage)!.data;
  assert.equal(data.propertyId,62); assert.equal(data.status,"NOVO"); assert.equal(data.agentId,3);
  assert.equal(data.advertisingConsentId,undefined); assert.equal(data.utmSource,undefined);
  data.notes = "Anotação preservada";
  await saveMetaLead(prisma,lead); assert.equal(data.notes,"Anotação preservada");
});

test("Modo de teste só grava dados fictícios oficiais e mantém contatos reais pendentes", async () => {
  const saved: ReturnType<typeof parseMetaLead>[] = [];
  let dummy = false;
  const deps = { ...dependencies(), testOnly: true, retrieve: async (e: MetaEvent) => {
    const data = raw(e);
    if (dummy) {
      data.field_data[0].values = ["<test lead: dummy data for full_name>"];
      data.field_data[1].values = ["<test lead: dummy data for phone_number>"];
    }
    return parseMetaLead(data, e, config.forms[e.formId]);
  }, save: async (lead: ReturnType<typeof parseMetaLead>) => { saved.push(lead); } };
  assert.equal((await handleMetaLead(request(payload()), deps)).status, 503);
  assert.equal(saved.length, 0);
  dummy = true;
  assert.equal((await handleMetaLead(request(payload()), deps)).status, 200);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].test, true);
  dummy = false;
  assert.equal((await handleMetaLead(request(payload()), { ...deps, testOnly: false })).status, 200);
  assert.equal(saved.length, 2);
});
