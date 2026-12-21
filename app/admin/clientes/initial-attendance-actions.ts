"use server";

import { revalidatePath } from "next/cache";
import { getAccessContext } from "../../../lib/admin/access";
import { prisma } from "../../../lib/prisma";
import { contactLead, ContactLeadError } from "../../../lib/clients/contact-lead";
import { parseInitialAttendance } from "../../../lib/clients/initial-attendance";

export async function confirmInitialAttendance(leadId: number, form: FormData): Promise<{ error?: string; clientId?: number }> {
  const access = await getAccessContext();
  let message: string;
  try {
    message = parseInitialAttendance(form);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Confira a mensagem enviada." };
  }
  let saved;
  try {
    saved = await prisma.$transaction(tx => contactLead(tx, leadId, access, new Date(), message));
  } catch (error) {
    return { error: error instanceof ContactLeadError ? error.message : "Não foi possível salvar. A mensagem continua aqui; tente novamente." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/clientes");
  revalidatePath(`/admin/clientes/${saved.clientId}`);
  return { clientId: saved.clientId };
}
