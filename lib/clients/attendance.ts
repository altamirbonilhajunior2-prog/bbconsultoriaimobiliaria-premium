import type { Prisma } from "../../generated/prisma/client";

export const attendanceKinds = ["Conversa", "Retorno", "Acompanhamento"] as const;
export class AttendanceError extends Error {}

export function parseAttendance(form: FormData, now = new Date()) {
  const kind = String(form.get("kind") ?? "");
  const description = String(form.get("description") ?? "").trim();
  const rawDate = String(form.get("eventAt") ?? "").trim();
  const propertyCode = String(form.get("propertyCode") ?? "").replace(/\s/g, "").toUpperCase();
  if (!attendanceKinds.some(value => value === kind)) throw new AttendanceError("Selecione o tipo de atendimento.");
  if (!description || description.length > 5000) throw new AttendanceError("Descreva o atendimento em até 5.000 caracteres.");
  if (propertyCode && !/^[A-Z]{2,10}\d{1,10}$/.test(propertyCode)) throw new AttendanceError("Confira o código do imóvel, por exemplo BBA023.");
  let eventAt = now;
  if (rawDate) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(rawDate)) throw new AttendanceError("Confira a data e a hora do atendimento.");
    eventAt = new Date(`${rawDate}:00-03:00`);
    if (!Number.isFinite(eventAt.getTime()) || new Date(eventAt.getTime() - 3 * 3600000).toISOString().slice(0, 16) !== rawDate ||
        eventAt.getUTCFullYear() < 2000 || eventAt.getTime() > now.getTime() + 60000) {
      throw new AttendanceError("Informe uma data válida de um atendimento já realizado, no horário de Brasília.");
    }
  }
  return { description: `${kind}\n\n${description}`, propertyCode, eventAt };
}

export function attendanceHeading(type: string, description: string | null) {
  if (type !== "CONTATO_REALIZADO") return null;
  return attendanceKinds.find(kind => description?.startsWith(`${kind}\n\n`)) ?? null;
}

export async function insertAttendance(
  tx: Pick<Prisma.TransactionClient, "client" | "property" | "commercialEvent" | "portalLead">,
  clientId: number,
  input: ReturnType<typeof parseAttendance>,
  access: { isAdmin: boolean; agentId: number | null },
) {
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new AttendanceError("Cliente inválido.");
  const client = await tx.client.findFirst({
    where: { id: clientId, ...(access.isAdmin ? {} : { agentId: access.agentId ?? -1 }) },
    select: { id: true },
  });
  if (!client) throw new AttendanceError("Cliente não encontrado ou sem permissão para registrar atendimento.");
  const property = input.propertyCode ? await tx.property.findUnique({ where: { code: input.propertyCode }, select: { id: true } }) : null;
  if (input.propertyCode && !property) throw new AttendanceError("Imóvel não encontrado. Confira o código informado.");
  // A historical attendance must not consume a newer inquiry or another agent's lead.
  const leadWhere: Prisma.PortalLeadWhereInput = {
    clientId: client.id, status: "NOVO", createdAt: { lte: input.eventAt },
    ...(access.isAdmin ? {} : { agentId: access.agentId ?? -1 }),
    ...(property ? { OR: [{ propertyId: property.id }, { propertyId: null, propertyCode: "GERAL" }] } : {}),
  };
  const leads = await tx.portalLead.findMany({ where: leadWhere, select: { id: true, contactedAt: true } });
  const contactedIds: number[] = [];
  for (const lead of leads) {
    const result = await tx.portalLead.updateMany({
      where: { ...leadWhere, id: lead.id },
      data: { status: "CONTATADO", contactedAt: lead.contactedAt ?? input.eventAt },
    });
    if (result.count) contactedIds.push(lead.id);
  }
  return tx.commercialEvent.create({ data: {
    clientId: client.id, agentId: access.agentId, type: "CONTATO_REALIZADO",
    ...(contactedIds.length === 1 ? { leadId: contactedIds[0] } : {}),
    description: input.description, eventAt: input.eventAt,
    ...(property ? { properties: { create: [{ propertyId: property.id }] } } : {}),
  }, select: { id: true } });
}
