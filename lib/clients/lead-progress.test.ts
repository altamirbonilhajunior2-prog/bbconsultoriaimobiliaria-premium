import test from "node:test";
import assert from "node:assert/strict";
import { leadStatusLabels, parseLeadProgress, saveLeadProgress } from "./lead-progress";

const now = new Date("2026-12-08T12:00:00Z");
const input = { leadId: 1, status: "CONTATADO" as const, notes: "Retorno registrado", version: now.toISOString() };
function fixture() {
  const lead = { id: 1, status: "CONTATADO", notes: "Histórico anterior", updatedAt: now, contactedAt: now, clientId: 2, propertyId: 9, client: { agentId: 3 } };
  const events: unknown[] = [];
  const scopes: unknown[] = [];
  let writes = 0;
  const tx = {
    $queryRaw: async () => [{ id: 1 }],
    portalLead: {
      findFirst: async (arg: unknown) => { scopes.push(arg); return lead; },
      update: async ({ data }: { data: object }) => { writes++; Object.assign(lead, data); return lead; },
    },
    commercialEvent: { create: async (arg: unknown) => { events.push(arg); return { id: 4 }; } },
  } as unknown as Parameters<typeof saveLeadProgress>[0];
  return { lead, events, scopes, tx, writes: () => writes };
}
test("observações na mesma etapa geram novo evento, preservam contato e não duplicam ao repetir", async () => {
  const f = fixture();
  assert.equal((await saveLeadProgress(f.tx, input, { isAdmin: false, agentId: 3 })).changed, true);
  assert.equal(f.events.length, 1);
  assert.equal(f.lead.contactedAt, now);
  assert.equal((await saveLeadProgress(f.tx, input, { isAdmin: false, agentId: 3 })).changed, false);
  assert.equal(f.writes(), 1);
  assert.equal(f.events.length, 1);
});
test("recusa tela desatualizada e cliente de outra carteira antes de qualquer gravação", async () => {
  const f = fixture();
  await assert.rejects(saveLeadProgress(f.tx, { ...input, version: new Date(0).toISOString() }, { isAdmin: true, agentId: null }), /outra tela/);
  await assert.rejects(saveLeadProgress(f.tx, input, { isAdmin: false, agentId: 8 }), /permissão/);
  assert.equal(f.writes(), 0);
  assert.equal(f.events.length, 0);
});
test("não trunca respostas já recebidas e valida ID e etapa integralmente", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries(input)) form.set(key, String(value));
  const longNotes = "a".repeat(6000);
  form.set("notes", longNotes);
  assert.equal(parseLeadProgress(form).notes, longNotes);
  form.set("leadId", "1abc");
  assert.throws(() => parseLeadProgress(form), /contato/);
  form.set("leadId", "1"); form.set("status", "toString");
  assert.throws(() => parseLeadProgress(form), /etapa/);
});

test("salvar Novo sem mudar campos registra contato uma vez e preserva observações", async () => {
  const f = fixture();
  f.lead.status = "NOVO";
  const firstContact = new Date("2026-12-08T15:00:00Z");
  Object.assign(f.lead, { contactedAt: null });
  const originalNotes = f.lead.notes;
  const request = { ...input, status: "NOVO" as const, notes: originalNotes };
  await saveLeadProgress(f.tx, request, { isAdmin: true, agentId: 3 }, firstContact);
  assert.equal(f.lead.status, "CONTATADO");
  assert.equal(f.lead.contactedAt, firstContact);
  assert.equal(f.lead.notes, originalNotes);
  assert.equal(f.lead.clientId, 2);
  assert.equal(f.lead.propertyId, 9);
  assert.equal((f.events[0] as { data: { type: string } }).data.type, "CONTATO_REALIZADO");
  assert.equal((await saveLeadProgress(f.tx, request, { isAdmin: true, agentId: 3 })).changed, false);
  assert.equal(f.events.length, 1);
});

test("salvar atendimento preserva todas as demais etapas selecionadas", async () => {
  for (const status of Object.keys(leadStatusLabels) as (keyof typeof leadStatusLabels)[]) {
    if (status === "NOVO") continue;
    const f = fixture();
    f.lead.status = status;
    await saveLeadProgress(f.tx, { ...input, status }, { isAdmin: true, agentId: 3 });
    assert.equal(f.lead.status, status);
    assert.equal(f.lead.contactedAt, now);
    assert.equal(f.events.length, 1);
  }
});
