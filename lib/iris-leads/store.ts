import type { Prisma, PrismaClient } from "../../generated/prisma/client";
import { JAGUARY_FORM, JAGUARY_PROPERTY, normalizePhone, phoneHash, welcomeEligibility, welcomeText, type WelcomeConfig } from "./policy";

export async function protectedContact(tx: Prisma.TransactionClient, phone: string) {
  const matches = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM "IrisConversation" WHERE
      regexp_replace(COALESCE("contactPhone", ''), '[^0-9]', '', 'g') IN (${phone}, ${phone.slice(2)})
      OR "externalContactId" IN (${phone}, ${phone.slice(2)}) LIMIT 1`;
  if (matches.length) return true; // All established conversations remain with their original handler.
  const jaguary = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM "PortalLead" WHERE regexp_replace(phone, '[^0-9]', '', 'g') IN (${phone}, ${phone.slice(2)})
      AND ("propertyCode" = ${JAGUARY_PROPERTY} OR notes LIKE ${"%" + JAGUARY_FORM + "%"} OR notes ILIKE '%jaguary%') LIMIT 1`;
  return jaguary.length > 0;
}

export async function enqueueWelcome(tx: Prisma.TransactionClient, leadId: number, config: WelcomeConfig | null, now = new Date()) {
  if (!config) return null;
  const initial = await tx.portalLead.findUnique({ where: { id: leadId } });
  if (!initial) return null;
  const evidence = welcomeEligibility(initial, config, now), phone = normalizePhone(initial.phone);
  if (!evidence || !phone) return null;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"manual-client:" + phone}))`;
  await tx.$queryRaw`SELECT id FROM "PortalLead" WHERE id = ${leadId} FOR UPDATE`;
  const lead = await tx.portalLead.findUniqueOrThrow({ where: { id: leadId } });
  if (await tx.irisLeadSuppression.findUnique({ where: { phoneHash: phoneHash(phone) } })) return null;
  if (!welcomeEligibility(lead, config, now) || normalizePhone(lead.phone) !== phone ||
      await tx.irisLeadSession.findUnique({ where: { phone } }) || await protectedContact(tx, phone)) return null;
  // Existing human service must not be interrupted by a new form submission.
  const clients = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM "Client" WHERE regexp_replace(phone, '[^0-9]', '', 'g') IN (${phone}, ${phone.slice(2)}) ORDER BY id LIMIT 2`;
  if (clients.length > 1 || (lead.clientId && clients.length && clients[0].id !== lead.clientId)) return null;
  let clientId = lead.clientId ?? clients[0]?.id;
  if (clientId && await tx.commercialEvent.findFirst({ where: { clientId, type: { not: "NOVO_CONTATO" } }, select: { id: true } })) return null;
  clientId ??= (await tx.client.create({ data: { name: lead.name, phone, agentId: lead.agentId }, select: { id: true } })).id;
  await tx.portalLead.update({ where: { id: lead.id }, data: { clientId } });
  const session = await tx.irisLeadSession.create({ data: { leadId, phone, phoneNumberId: config.phoneNumberId,
    consentEvidence: evidence, messages: { create: { kind: "WELCOME", text: welcomeText(lead.name) } } } });
  await tx.commercialEvent.create({ data: { clientId, leadId, agentId: lead.agentId, type: "NOVO_CONTATO",
    description: `Solicitação recebida. Saudação da Íris aguardando envio. ${lead.propertyCode === "GERAL" ? "Atendimento geral." : `Interesse no imóvel ${lead.propertyCode}.`}`,
    ...(lead.propertyId ? { properties: { create: { propertyId: lead.propertyId } } } : {}) } });
  // Deliberately leave NOVO/contactedAt untouched: a greeting is not human attendance.
  return session.id;
}

export async function recoverNewLeads(db: PrismaClient, config: WelcomeConfig) {
  const leads = await db.portalLead.findMany({ where: { createdAt: { gte: config.startedAt }, status: "NOVO", irisLeadSession: null },
    orderBy: { createdAt: "desc" }, take: 100, select: { id: true } });
  for (const lead of leads) await db.$transaction(tx => enqueueWelcome(tx, lead.id, config));
}

export async function recordEvent(tx: Prisma.TransactionClient, sessionId: string, description: string) {
  const session = await tx.irisLeadSession.findUniqueOrThrow({ where: { id: sessionId }, include: { lead: true } });
  if (!session.lead.clientId) return;
  await tx.commercialEvent.create({ data: { clientId: session.lead.clientId, leadId: session.leadId,
    agentId: session.lead.agentId, type: "CONTATO_REALIZADO", description: `Íris — atendimento automático\n\n${description}`,
    ...(session.lead.propertyId ? { properties: { create: { propertyId: session.lead.propertyId } } } : {}) } });
}
