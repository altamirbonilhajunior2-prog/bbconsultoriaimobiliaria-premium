import type { Prisma } from "../../generated/prisma/client";

export class AgentDeletionError extends Error {}
export const agentLinkCounts = {
  capturedOwners: true, capturedProperties: true, coCapturedProperties: true,
  clients: true, portalLeads: true, visits: true, proposals: true,
  rentalProposals: true, commercialEvents: true, irisConversations: true,
} as const;

export async function deleteBroker(tx: Prisma.TransactionClient, id: number, replacementId: number | null, currentEmail: string) {
  if (!Number.isSafeInteger(id) || id <= 0) throw new AgentDeletionError("Corretor inválido.");
  const agent = await tx.agent.findUnique({ where: { id }, include: { _count: { select: agentLinkCounts } } });
  if (!agent) throw new AgentDeletionError("Este corretor já foi excluído. Atualize a página.");
  if (agent.role !== "CAPTADOR" || agent.email.toLowerCase() === currentEmail.toLowerCase()) {
    throw new AgentDeletionError("Não é permitido excluir administradores ou o próprio acesso por este botão.");
  }
  const operationalLinks = agent._count.capturedOwners + agent._count.capturedProperties + agent._count.coCapturedProperties + agent._count.clients + agent._count.portalLeads + agent._count.irisConversations;
  if (operationalLinks > 0 && !replacementId) throw new AgentDeletionError("Escolha outro responsável para os cadastros vinculados.");
  if (replacementId !== null) {
    if (!Number.isSafeInteger(replacementId) || replacementId <= 0 || replacementId === id) throw new AgentDeletionError("Escolha outro responsável ativo.");
    const replacement = await tx.agent.findUnique({ where: { id: replacementId }, select: { active: true } });
    if (!replacement?.active) throw new AgentDeletionError("O novo responsável precisa estar ativo. Atualize a página.");
    await tx.owner.updateMany({ where: { capturedById: id }, data: { capturedById: replacementId } });
    // Avoid assigning the same person as both primary and secondary broker.
    await tx.property.updateMany({ where: { captorId: id, coCaptorId: replacementId }, data: { coCaptorId: null } });
    await tx.property.updateMany({ where: { captorId: id }, data: { captorId: replacementId } });
    await tx.property.updateMany({ where: { coCaptorId: id, captorId: replacementId }, data: { coCaptorId: null } });
    await tx.property.updateMany({ where: { coCaptorId: id }, data: { coCaptorId: replacementId } });
    await tx.client.updateMany({ where: { agentId: id }, data: { agentId: replacementId } });
    await tx.portalLead.updateMany({ where: { agentId: id }, data: { agentId: replacementId } });
    await tx.irisConversation.updateMany({ where: { agentId: id }, data: { agentId: replacementId } });
  }
  // Historical visits, proposals and events are NOT reassigned to another author.
  // Their optional Agent relation uses SetNull; their data and signatures remain intact.
  await tx.agent.delete({ where: { id } });
}
