import type { Prisma } from "../../generated/prisma/client";
import { initialAttendancePrefix } from "./initial-attendance";

export class ContactLeadError extends Error {}

export const pendingLeadWhere = { status: "NOVO" } as const;

// Runs in one transaction: matching, linking and the first contact must succeed together.
export async function contactLead(
  tx: Prisma.TransactionClient,
  leadId: number,
  access: { isAdmin: boolean; agentId: number | null },
  now = new Date(),
  initialMessage?: string,
) {
  if (!Number.isSafeInteger(leadId) || leadId <= 0) throw new ContactLeadError("Contato inválido.");
  if (!access.isAdmin && !access.agentId) throw new ContactLeadError("Acesso não autorizado.");
  const scope = { id: leadId, ...(access.isAdmin ? {} : { agentId: access.agentId }) };
  const initial = await tx.portalLead.findFirst({ where: scope, select: { phone: true } });
  if (!initial) throw new ContactLeadError("Contato não encontrado ou sem permissão.");
  const digits = initial.phone.replace(/\D/g, "");
  const phone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  if (!/^55\d{10,11}$/.test(phone)) throw new ContactLeadError("Confira o telefone antes de vincular este contato.");
  // Same lock as manual registration; serialize repeat clicks and inquiries for the same phone.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"manual-client:" + phone}))`;
  await tx.$queryRaw`SELECT id FROM "PortalLead" WHERE id = ${leadId} FOR UPDATE`;
  const lead = await tx.portalLead.findFirst({ where: scope });
  if (!lead || lead.phone !== initial.phone) throw new ContactLeadError("O contato mudou. Atualize a página e tente novamente.");

  let clientId = lead.clientId;
  if (clientId) {
    const client = await tx.client.findFirst({ where: {
      id: clientId, ...(access.isAdmin ? {} : { agentId: access.agentId }),
    }, select: { id: true } });
    if (!client) throw new ContactLeadError("Sem permissão para alterar o cliente vinculado.");
  } else {
    const matches = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Client"
      WHERE regexp_replace(phone, '[^0-9]', '', 'g') IN (${phone}, ${phone.slice(2)})
        AND (${access.isAdmin} OR "agentId" = ${access.agentId})
      ORDER BY id LIMIT 2`;
    if (matches.length > 1) throw new ContactLeadError("Há mais de um cliente com este telefone. Confira os cadastros antes de vincular.");
    clientId = matches[0]?.id ?? (await tx.client.create({ data: {
      name: lead.name, phone, agentId: lead.agentId,
    }, select: { id: true } })).id;
  }

  const propertyRelation = lead.propertyId ? { properties: { create: { propertyId: lead.propertyId } } } : {};
  // The phone and lead locks above also serialize retries and double clicks.
  const recordedInitial = initialMessage ? await tx.commercialEvent.findFirst({ where: {
    leadId: lead.id, type: "CONTATO_REALIZADO", description: { startsWith: initialAttendancePrefix },
  }, select: { id: true } }) : null;
  if (!lead.clientId) {
    await tx.portalLead.update({ where: { id: lead.id }, data: { clientId } });
    // Keep any already recorded events and associate the original inquiry with its property.
    await tx.commercialEvent.updateMany({ where: { leadId: lead.id }, data: { clientId } });
    const original = await tx.commercialEvent.findFirst({ where: { leadId: lead.id, type: "NOVO_CONTATO" }, select: { id: true } });
    if (!original) await tx.commercialEvent.create({ data: {
      clientId, leadId: lead.id, agentId: access.agentId, type: "NOVO_CONTATO",
      description: lead.propertyCode === "GERAL" ? "Novo contato recebido para atendimento geral B&B."
        : `Novo contato interessado no imóvel ${lead.propertyCode} — ${lead.propertyTitle}.`,
      eventAt: lead.createdAt, ...propertyRelation,
    } });
  }

  if (lead.status === "NOVO") {
    await tx.portalLead.update({ where: { id: lead.id }, data: {
      status: "CONTATADO", contactedAt: lead.contactedAt ?? now,
    } });
  }
  if ((lead.status === "NOVO" && !recordedInitial) || (initialMessage && !recordedInitial)) {
    await tx.commercialEvent.create({ data: {
      clientId, leadId: lead.id, agentId: access.agentId, type: "CONTATO_REALIZADO",
      description: initialMessage ? `${initialAttendancePrefix}${initialMessage}` : "Cliente marcado como contatado no CRM.",
      eventAt: now, ...propertyRelation,
    } });
  }
  return { clientId };
}
