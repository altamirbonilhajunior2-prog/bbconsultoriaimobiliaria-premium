"use server";

import { revalidatePath } from "next/cache";
import { getAccessContext } from "../../../../lib/admin/access";
import { prisma } from "../../../../lib/prisma";
import { AttendanceError, insertAttendance, parseAttendance } from "../../../../lib/clients/attendance";

export type AttendanceState = { error?: string; savedId?: number };

export async function registerAttendance(clientId: number, _state: AttendanceState, form: FormData): Promise<AttendanceState> {
  const access = await getAccessContext();
  let input: ReturnType<typeof parseAttendance>;
  let saved;
  try {
    input = parseAttendance(form);
    saved = await prisma.$transaction(tx => insertAttendance(tx, clientId, input, access));
  } catch (error) {
    return { error: error instanceof AttendanceError ? error.message : "Não foi possível salvar o atendimento. Tente novamente." };
  }
  revalidatePath(`/admin/clientes/${clientId}`);
  revalidatePath("/admin/clientes");
  revalidatePath("/admin");
  if (input.propertyCode) revalidatePath(`/admin/imoveis/${input.propertyCode.toLowerCase()}`);
  return { savedId: saved.id };
}
