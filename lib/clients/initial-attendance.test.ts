import test from "node:test";
import assert from "node:assert/strict";
import { contactLead } from "./contact-lead";
import { initialAttendancePrefix, parseInitialAttendance } from "./initial-attendance";

const access = { isAdmin: true, agentId: 1 };
const now = new Date("2026-12-21T19:00:00Z");
const message = "Olá, Cliente de teste! Boa tarde, tudo bem?\n\nConheça o Pátio: https://www.bbconsultoriaimoveis.com.br/imovel/bba002";

function fixture(status = "NOVO", linked: number | null = 17) {
  const lead = { id: 80, clientId: linked, agentId: 1, status, name: "Cliente de teste", phone: "11900000000", propertyId: 2,
    propertyCode: "BBA002", propertyTitle: "Pátio", contactedAt: null as Date | null, createdAt: now };
  const events: { id: number; type: string; description: string; leadId: number; clientId: number; eventAt: Date; properties?: unknown }[] = [];
  const scopes: unknown[] = [];
  let allowLead = true;
  let allowClient = true;
  const tx = {
    $executeRaw: async () => 1,
    $queryRaw: async (parts: TemplateStringsArray) => parts.join("").includes('FROM "Client"') ? [{ id: 17 }] : [{ id: lead.id }],
    portalLead: {
      findFirst: async ({ where }: { where: unknown }) => { scopes.push(where); return allowLead ? { ...lead } : null; },
      update: async ({ data }: { data: Partial<typeof lead> }) => Object.assign(lead, data),
    },
    client: { findFirst: async () => allowClient ? { id: 17 } : null },
    commercialEvent: {
      findFirst: async ({ where }: { where: { type: string; description?: { startsWith: string } } }) => events.find(event =>
        event.type === where.type && (!where.description || event.description.startsWith(where.description.startsWith))) ?? null,
      create: async ({ data }: { data: Omit<(typeof events)[number], "id"> }) => { const event = { id: events.length + 1, ...data }; events.push(event); return event; },
      updateMany: async () => ({ count: 0 }),
    },
  } as unknown as Parameters<typeof contactLead>[0];
  return { tx, lead, events, scopes, denyLead: () => { allowLead = false; }, denyClient: () => { allowClient = false; } };
}

test("exige confirmação explícita e preserva o texto revisado", () => {
  const form = new FormData();
  form.set("message", message);
  assert.throws(() => parseInitialAttendance(form), /Confirme/);
  form.set("confirmed", "yes");
  assert.equal(parseInitialAttendance(form), message);
  for (const invalid of [" ", "a".repeat(5001)]) {
    form.set("message", invalid);
    assert.throws(() => parseInitialAttendance(form), /Confira/);
  }
});

test("confirma a mensagem, vincula imóvel e registra uma única conversa; repetição não duplica", async () => {
  const f = fixture();
  await contactLead(f.tx, 80, access, now, message);
  assert.equal(f.lead.status, "CONTATADO");
  assert.equal(f.lead.contactedAt, now);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].description, initialAttendancePrefix + message);
  assert.deepEqual(f.events[0].properties, { create: { propertyId: 2 } });
  assert.equal(f.events[0].clientId, 17);
  assert.equal(f.events[0].leadId, 80);
  await contactLead(f.tx, 80, access, new Date(now.getTime() + 60000), message);
  assert.equal(f.events.length, 1);
  assert.equal(f.lead.contactedAt, now);
});

test("vincula lead sem ficha ao cliente existente e preserva o novo contato", async () => {
  const f = fixture("NOVO", null);
  await contactLead(f.tx, 80, access, now, message);
  assert.equal(f.lead.clientId, 17);
  assert.deepEqual(f.events.map(e => e.type), ["NOVO_CONTATO", "CONTATO_REALIZADO"]);
});

test("confirmação tardia preserva outras etapas e mensagens já registradas", async () => {
  for (const status of ["CONTATADO", "QUALIFICADO", "VISITA_AGENDADA", "PROPOSTA", "EM_NEGOCIACAO", "CONVERTIDO", "ENCERRADO"]) {
    const f = fixture(status);
    f.events.push({ id: 1, type: "CONTATO_REALIZADO", description: "Histórico anterior", leadId: 80, clientId: 17, eventAt: now });
    await contactLead(f.tx, 80, access, now, message);
    assert.equal(f.lead.status, status);
    assert.equal(f.events[0].description, "Histórico anterior");
    assert.equal(f.events.length, 2);
  }
});

test("bloqueia atendimento fora da carteira, cliente sem permissão e identificador inválido", async () => {
  const f = fixture();
  f.denyLead();
  await assert.rejects(contactLead(f.tx, 80, { isAdmin: false, agentId: 9 }, now, message), /permissão/);
  assert.deepEqual(f.scopes[0], { id: 80, agentId: 9 });
  assert.equal(f.events.length, 0);
  const g = fixture();
  g.denyClient();
  await assert.rejects(contactLead(g.tx, 80, access, now, message), /permissão/);
  await assert.rejects(contactLead(g.tx, -1, access, now, message), /inválido/);
  await assert.rejects(contactLead(g.tx, 80, { isAdmin: false, agentId: null }, now, message), /autorizado/);
  assert.equal(g.events.length, 0);
});

test("botão Cliente contatado mantém o comportamento anterior", async () => {
  const f = fixture();
  await contactLead(f.tx, 80, access, now);
  await contactLead(f.tx, 80, access, now);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].description, "Cliente marcado como contatado no CRM.");
});
