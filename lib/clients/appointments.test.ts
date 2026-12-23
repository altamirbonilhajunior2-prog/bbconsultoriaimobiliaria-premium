import test from "node:test";
import assert from "node:assert/strict";
import { parseAppointment, appointmentDayBounds, appointmentReminder, clientAppointmentScope, createAppointment, closeAppointment } from "./appointments";

const now = new Date("2026-12-23T19:00:00Z");
function form(date = "2027-01-11T10:00", notes = "Retomar Belle Mont.") {
  const data = new FormData(); data.set("scheduledAt", date); data.set("notes", notes); return data;
}
test("agenda 11/01 às 10h de Brasília como 13h UTC e preserva observações", () => {
  const result = parseAppointment(form(), now);
  assert.equal(result.scheduledAt.toISOString(), "2027-01-11T13:00:00.000Z");
  assert.equal(result.notes, "Retomar Belle Mont.");
});
test("rejeita data passada, calendário impossível, horário inválido e observações excessivas", () => {
  for (const date of ["", "2026-12-22T10:00", "2027-02-30T10:00", "2027-01-11T24:30", "2027-01-11T10:00Z"]) assert.throws(() => parseAppointment(form(date), now));
  assert.throws(() => parseAppointment(form(undefined, "x".repeat(5001)), now));
  assert.equal(parseAppointment(form(undefined, ""), now).notes, "");
});
test("lembrete usa o dia de Brasília, desde o início do dia, e mantém atrasados", () => {
  const date = new Date("2027-01-11T13:00:00Z");
  assert.equal(appointmentReminder(date, new Date("2027-01-11T02:59:00Z")), "Agendado");
  assert.equal(appointmentReminder(date, new Date("2027-01-11T03:00:00Z")), "Hoje");
  assert.equal(appointmentReminder(date, new Date("2027-01-12T02:59:00Z")), "Hoje");
  assert.equal(appointmentReminder(date, new Date("2027-01-12T03:00:00Z")), "Em atraso");
  const bounds = appointmentDayBounds(new Date("2027-01-12T02:59:00Z"));
  assert.equal(bounds.start.toISOString(), "2027-01-11T03:00:00.000Z");
  assert.equal(bounds.end.toISOString(), "2027-01-12T03:00:00.000Z");
});
test("corretor sem cadastro não acessa carteira e administrador vê a agenda completa", () => {
  assert.deepEqual(clientAppointmentScope({ isAdmin: false, agentId: null }), { agentId: -1 });
  assert.deepEqual(clientAppointmentScope({ isAdmin: false, agentId: 9 }), { agentId: 9 });
  assert.deepEqual(clientAppointmentScope({ isAdmin: true, agentId: null }), {});
});
test("agendar verifica cliente e carteira, sem gravar contato realizado nem mudar etapa", async () => {
  let allowed = false; const scopes: unknown[] = []; const writes: unknown[] = [];
  const tx = {
    client: { findFirst: async (args: { where: unknown }) => { scopes.push(args.where); return allowed ? { id: 47 } : null; } },
    clientAppointment: { create: async (args: unknown) => { writes.push(args); return { id: 1 }; } },
  } as unknown as Parameters<typeof createAppointment>[0];
  const input = parseAppointment(form(), now);
  await assert.rejects(createAppointment(tx, 47, input, { isAdmin: false, agentId: 7 }), /permissão/);
  assert.deepEqual(scopes[0], { id: 47, agentId: 7 }); assert.equal(writes.length, 0);
  allowed = true;
  await createAppointment(tx, 47, input, { isAdmin: true, agentId: null });
  assert.deepEqual(writes[0], { data: { clientId: 47, ...input, createdById: null }, select: { id: true } });
  await assert.rejects(createAppointment(tx, -1, input, { isAdmin: true, agentId: null }), /inválido/);
});
test("baixa é atômica, exige resumo, respeita a carteira e não permite segunda baixa", async () => {
  const writes: { where: unknown; data: unknown }[] = []; let count = 1;
  const tx = { clientAppointment: { updateMany: async (args: { where: unknown; data: unknown }) => { writes.push(args); return { count }; } } } as unknown as Parameters<typeof closeAppointment>[0];
  const access = { isAdmin: false, agentId: 9 };
  await assert.rejects(closeAppointment(tx, 47, 1, "REALIZADO", "", access, now), /Descreva/);
  await assert.rejects(closeAppointment(tx, 47, 1, "OTHER", "", access, now), /Escolha/);
  assert.equal(writes.length, 0);
  await closeAppointment(tx, 47, 1, "REALIZADO", "Cliente pediu uma visita.", access, now);
  assert.deepEqual(writes[0], { where: { id: 1, clientId: 47, status: "PENDENTE", client: { agentId: 9 } }, data: { status: "REALIZADO", result: "Cliente pediu uma visita.", closedAt: now } });
  count = 0;
  await assert.rejects(closeAppointment(tx, 47, 1, "CANCELADO", "", access, now), /já foi finalizado/);
});
