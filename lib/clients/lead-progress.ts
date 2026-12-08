import type { Prisma, CommercialEventType } from "../../generated/prisma/client";

export const leadStatusLabels = {
  NOVO: "Novo", CONTATADO: "Contatado", QUALIFICADO: "Cliente qualificado",
  VISITA_AGENDADA: "Visita agendada", PROPOSTA: "Proposta", EM_NEGOCIACAO: "Em negociação",
  CONVERTIDO: "Negócio concluído", ENCERRADO: "Encerrado",
} as const;
export type LeadProgressStatus = keyof typeof leadStatusLabels;
export class LeadProgressError extends Error {}

export function parseLeadProgress(form: FormData) {
  const leadId = Number(form.get("leadId"));
  const status = String(form.get("status") ?? "");
  const notes = String(form.get("notes") ?? "").trim();
  const version = String(form.get("version") ?? "");
  if (!Number.isSafeInteger(leadId) || leadId <= 0 || !Object.hasOwn(leadStatusLabels, status)) {
    throw new LeadProgressError("Confira o contato e a etapa comercial selecionada.");
  }
  if (notes.length > 20000) throw new LeadProgressError("As observações devem ter até 20.000 caracteres.");
  if (!version || !Number.isFinite(Date.parse(version))) throw new LeadProgressError("Atualize a página antes de salvar o atendimento.");
  return { leadId, status: status as LeadProgressStatus, notes: notes || null, version };
}

// Read, compare and append the event inside the caller's transaction.
export async function saveLeadProgress(tx: Prisma.TransactionClient, input: ReturnType<typeof parseLeadProgress>, access: { isAdmin: boolean; agentId: number | null }, now = new Date()) {
  const scope = { id: input.leadId, ...(access.isAdmin ? {} : { agentId: access.agentId ?? -1 }) };
  await tx.$queryRaw`SELECT id FROM "PortalLead" WHERE id = ${input.leadId} FOR UPDATE`;
  const lead = await tx.portalLead.findFirst({ where: scope, include: { client: { select: { agentId: true } } } });
  if (!lead || (!access.isAdmin && lead.client && lead.client.agentId !== access.agentId)) {
    throw new LeadProgressError("Contato não encontrado ou sem permissão para salvar o atendimento.");
  }
  // Saving an attendance is itself the first contact; retain every other selected stage.
  const status = input.status === "NOVO" ? "CONTATADO" : input.status;
  const changed = lead.status !== status || lead.notes !== input.notes;
  if (!changed) return { clientId: lead.clientId, changed: false };
  if (lead.updatedAt.toISOString() !== input.version) throw new LeadProgressError("Este contato foi atualizado em outra tela. Copie suas observações e recarregue a página antes de salvar.");
  await tx.portalLead.update({ where: { id: lead.id }, data: {
    status, notes: input.notes,
    contactedAt: lead.contactedAt ?? now,
  } });
  if (lead.clientId) {
    const types: Record<LeadProgressStatus, CommercialEventType> = {
      NOVO: "NOVO_CONTATO", CONTATADO: "CONTATO_REALIZADO", QUALIFICADO: "CLIENTE_QUALIFICADO",
      VISITA_AGENDADA: "VISITA_AGENDADA", PROPOSTA: "PROPOSTA_APRESENTADA", EM_NEGOCIACAO: "NEGOCIACAO",
      CONVERTIDO: "NEGOCIO_CONCLUIDO", ENCERRADO: "PERDIDO_ENCERRADO",
    };
    await tx.commercialEvent.create({ data: {
      clientId: lead.clientId, leadId: lead.id, agentId: access.agentId,
      type: types[status], eventAt: now,
      description: `Atendimento salvo. Etapa: ${leadStatusLabels[status]}.${input.notes ? `\n\n${input.notes}` : "\n\nObservações removidas neste atendimento; registros anteriores preservados."}`,
      ...(lead.propertyId ? { properties: { create: { propertyId: lead.propertyId } } } : {}),
    } });
  }
  return { clientId: lead.clientId, changed: true };
}
