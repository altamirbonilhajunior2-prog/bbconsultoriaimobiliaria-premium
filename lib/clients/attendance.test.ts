import test from "node:test";
import assert from "node:assert/strict";
import { attendanceHeading, attendanceKinds, insertAttendance, parseAttendance } from "./attendance";

const now = new Date("2026-12-02T15:00:00Z");
function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ kind: "Conversa", description: "Cliente pediu mais opções.", ...values })) data.set(key, value);
  return data;
}

test("registra três tipos e preserva a data em Brasília e o relato completo", () => {
  for (const kind of attendanceKinds) {
    const input = parseAttendance(form({ kind, eventAt: "2026-11-27T13:00", propertyCode: "bba 023" }), now);
    assert.equal(input.eventAt.toISOString(), "2026-11-27T16:00:00.000Z");
    assert.equal(input.propertyCode, "BBA023");
    assert.equal(attendanceHeading("CONTATO_REALIZADO", input.description), kind);
    assert.equal(input.description, `${kind}\n\nCliente pediu mais opções.`);
  }
  assert.equal(parseAttendance(form(), now).eventAt, now);
  assert.equal(attendanceHeading("VISITA_REALIZADA", "Conversa\n\ntexto"), null);
  assert.equal(attendanceHeading("CONTATO_REALIZADO", "Contato antigo"), null);
});

test("rejeita tipos adulterados, relatos vazios, datas inválidas e futuras", () => {
  const invalid: Record<string, string>[] = [{ kind: "VISITA_REALIZADA" }, { description: " " }, { description: "a".repeat(5001) },
    { eventAt: "2026-02-30T13:00" }, { eventAt: "2026-12-03T13:00" }, { eventAt: "2026-12-02T25:00" },
    { eventAt: "2000" }, { propertyCode: "BBA023, BBC004" }];
  for (const values of invalid) {
    assert.throws(() => parseAttendance(form(values), now));
  }
});

test("verifica a carteira no servidor e grava somente um evento, sem mudar visita ou proposta", async () => {
  let allowed = false;
  let propertyExists = true;
  const scopes: unknown[] = [];
  const writes: { data: Record<string, unknown> }[] = [];
  const tx = {
    client: { findFirst: async (args: { where: unknown }) => { scopes.push(args.where); return allowed ? { id: 3 } : null; } },
    property: { findUnique: async () => propertyExists ? { id: 23 } : null },
    portalLead: { findMany: async () => [] },
    commercialEvent: { create: async (args: { data: Record<string, unknown> }) => { writes.push(args); return { id: 45 }; } },
  } as unknown as Parameters<typeof insertAttendance>[0];
  const input = parseAttendance(form({ kind: "Retorno", propertyCode: "BBA023" }), now);
  await assert.rejects(insertAttendance(tx, 3, input, { isAdmin: false, agentId: 7 }), /permissão/);
  assert.deepEqual(scopes[0], { id: 3, agentId: 7 });
  assert.equal(writes.length, 0);
  allowed = true;
  propertyExists = false;
  await assert.rejects(insertAttendance(tx, 3, input, { isAdmin: true, agentId: null }), /Imóvel não encontrado/);
  assert.equal(writes.length, 0);
  propertyExists = true;
  await insertAttendance(tx, 3, input, { isAdmin: true, agentId: null });
  assert.deepEqual(writes[0].data, { clientId: 3, agentId: null, type: "CONTATO_REALIZADO", description: input.description,
    eventAt: now, properties: { create: [{ propertyId: 23 }] } });
  await insertAttendance(tx, 3, parseAttendance(form(), now), { isAdmin: false, agentId: 7 });
  assert.equal(writes[1].data.properties, undefined);
  assert.equal(writes[1].data.agentId, 7);
  await assert.rejects(insertAttendance(tx, -1, input, { isAdmin: true, agentId: null }), /Cliente inválido/);
});
