"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../../../lib/prisma";
import { requireAdmin } from "../../../lib/admin/access";
import { AgentDeletionError, deleteBroker } from "../../../lib/admin/agent-deletion";
import { createInvitationToken, isPendingInvitation } from "../../../lib/admin/agent-invitation";

export async function deleteAgent(id: number, replacementId: number | null, confirmed: boolean) {
  const user = await requireAdmin();
  if (confirmed !== true) return { error: "Confirme a exclusão antes de continuar." };
  try {
    await prisma.$transaction(tx => deleteBroker(tx, id, replacementId, user.email ?? ""), { isolationLevel: "Serializable" });
  } catch (error) {
    return { error: error instanceof AgentDeletionError ? error.message : "Não foi possível excluir. Os cadastros foram preservados. Atualize a página e tente novamente." };
  }
  revalidatePath("/admin", "layout");
  return { success: true };
}

export async function getAgentInvitation(id: number) {
  await requireAdmin();
  const agent = await prisma.agent.findUnique({ where: { id }, select: { id: true, active: true, role: true, passwordHash: true } });
  if (!agent || agent.active || agent.role !== "CAPTADOR" || !isPendingInvitation(agent.passwordHash)) {
    return { error: "Este corretor não possui convite pendente." };
  }
  return { token: createInvitationToken(agent.id, agent.passwordHash) };
}
