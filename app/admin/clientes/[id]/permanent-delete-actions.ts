"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAccessContext } from "../../../../lib/admin/access";
import { prisma } from "../../../../lib/prisma";
import { ClientDeletionError, deleteClientPermanently, parseClientDeletion } from "../../../../lib/clients/permanent-deletion";

export async function permanentlyDeleteClientAction(_previous: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const access = await getAccessContext();
  try {
    const input = parseClientDeletion(form);
    await prisma.$transaction(tx => deleteClientPermanently(tx, input, access.isAdmin));
  } catch (error) {
    return { error: error instanceof ClientDeletionError ? error.message : "Não foi possível excluir o cadastro. Nenhum registro foi apagado. Atualize a ficha e tente novamente." };
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/clientes?excluido=1");
}
