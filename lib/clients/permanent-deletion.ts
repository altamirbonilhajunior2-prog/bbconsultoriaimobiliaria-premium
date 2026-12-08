import type { Prisma } from "../../generated/prisma/client";

export class ClientDeletionError extends Error {}

export function parseClientDeletion(form: FormData) {
  const clientId = Number(form.get("clientId"));
  const version = String(form.get("version") ?? "");
  if (!Number.isSafeInteger(clientId) || clientId <= 0) throw new ClientDeletionError("Cliente inválido.");
  if (form.get("confirmation") !== "EXCLUIR" || form.get("confirmPermanentDeletion") !== "sim") {
    throw new ClientDeletionError("Digite EXCLUIR e confirme a exclusão definitiva dos registros para continuar.");
  }
  if (!version || !Number.isFinite(Date.parse(version))) throw new ClientDeletionError("Atualize a ficha antes de excluir.");
  return { clientId, version };
}

// Caller must use a transaction: all client-owned records are removed or nothing changes.
export async function deleteClientPermanently(tx: Prisma.TransactionClient, input: ReturnType<typeof parseClientDeletion>, isAdmin: boolean) {
  if (!isAdmin) throw new ClientDeletionError("Apenas administradores podem excluir clientes definitivamente.");
  await tx.$queryRaw`SELECT id FROM "Client" WHERE id = ${input.clientId} FOR UPDATE`;
  const client = await tx.client.findUnique({ where: { id: input.clientId } });
  if (!client) throw new ClientDeletionError("Cliente não encontrado. Ele pode já ter sido excluído.");
  if (client.updatedAt.toISOString() !== input.version) throw new ClientDeletionError("Este cadastro foi atualizado em outra tela. Recarregue e confira antes de excluir.");
  const where = { clientId: client.id };
  await tx.commercialEvent.deleteMany({ where });
  await tx.propertyVisit.deleteMany({ where });
  await tx.propertyProposal.deleteMany({ where });
  await tx.propertyRentalProposal.deleteMany({ where });
  await tx.irisConversation.deleteMany({ where });
  await tx.portalLead.deleteMany({ where });
  await tx.client.delete({ where: { id: client.id } });
  return client.id;
}
