import type { Prisma } from "../../generated/prisma/client";

export class AppointmentError extends Error {}
export type AppointmentAccess = { isAdmin: boolean; agentId: number | null };
export function clientAppointmentScope(access: AppointmentAccess) {
  return access.isAdmin ? {} : { agentId: access.agentId ?? -1 };
}
export function parseAppointment(form: FormData, now = new Date()) {
  const raw = String(form.get("scheduledAt") ?? "");
  const notes = String(form.get("notes") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) throw new AppointmentError("Informe a data e o horário de Brasília.");
  const scheduledAt = new Date(`${raw}:00-03:00`);
  if (!Number.isFinite(scheduledAt.getTime()) || new Date(scheduledAt.getTime() - 10800000).toISOString().slice(0, 16) !== raw || scheduledAt <= now) {
    throw new AppointmentError("Escolha uma data e um horário futuros válidos.");
  }
  if (notes.length > 5000) throw new AppointmentError("Use até 5.000 caracteres nas observações.");
  return { scheduledAt, notes };
}
export function appointmentDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(date);
}
export function appointmentDayBounds(now = new Date()) {
  const date = new Date(now.getTime() - 10800000).toISOString().slice(0, 10);
  const start = new Date(`${date}T00:00:00-03:00`);
  return { start, end: new Date(start.getTime() + 86400000) };
}
export function appointmentReminder(scheduledAt: Date, now = new Date()) {
  const day = (value: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
  if (day(scheduledAt) === day(now)) return "Hoje";
  return scheduledAt < now ? "Em atraso" : "Agendado";
}
type Tx = Pick<Prisma.TransactionClient, "client" | "clientAppointment">;
export async function createAppointment(tx: Tx, clientId: number, input: ReturnType<typeof parseAppointment>, access: AppointmentAccess) {
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new AppointmentError("Cliente inválido.");
  const client = await tx.client.findFirst({ where: { id: clientId, ...clientAppointmentScope(access) }, select: { id: true } });
  if (!client) throw new AppointmentError("Cliente não encontrado ou sem permissão.");
  return tx.clientAppointment.create({ data: { clientId, ...input, createdById: access.agentId }, select: { id: true } });
}
export async function closeAppointment(tx: Tx, clientId: number, appointmentId: number, outcome: string, summary: string, access: AppointmentAccess, now = new Date()) {
  if (![clientId, appointmentId].every(id => Number.isSafeInteger(id) && id > 0)) throw new AppointmentError("Agendamento inválido.");
  if (outcome !== "REALIZADO" && outcome !== "CANCELADO") throw new AppointmentError("Escolha concluir ou cancelar o agendamento.");
  const result = summary.trim();
  if (result.length > 5000 || (outcome === "REALIZADO" && !result)) throw new AppointmentError("Descreva o atendimento realizado em até 5.000 caracteres.");
  const changed = await tx.clientAppointment.updateMany({
    where: { id: appointmentId, clientId, status: "PENDENTE", client: clientAppointmentScope(access) },
    data: { status: outcome, result, closedAt: now },
  });
  if (!changed.count) throw new AppointmentError("Esse agendamento já foi finalizado ou não está disponível para você.");
}
