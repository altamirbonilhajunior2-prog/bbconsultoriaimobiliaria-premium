import type { Prisma } from "../../generated/prisma/client";

export async function setClientActive(
  db: Pick<Prisma.TransactionClient, "client">,
  clientId: number,
  active: boolean,
  isAdmin: boolean,
) {
  if (!isAdmin) throw new Error("Apenas administradores podem inativar ou reativar clientes.");
  if (!Number.isSafeInteger(clientId) || clientId <= 0 || typeof active !== "boolean") {
    throw new Error("Cliente ou ação inválida.");
  }
  // Only the status changes: all identity, history and relationship records stay intact.
  // Repeated requests must not reset a converted customer's status.
  return db.client.updateMany({
    where: { id: clientId, status: active ? "INATIVO" : { not: "INATIVO" } },
    data: { status: active ? "ATIVO" : "INATIVO" },
  });
}
