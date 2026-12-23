"use server";

import { revalidatePath } from "next/cache";
import { getAccessContext } from "../../../../lib/admin/access";
import { prisma } from "../../../../lib/prisma";
import { AppointmentError, parseAppointment, createAppointment, closeAppointment } from "../../../../lib/clients/appointments";

export type AppointmentState = { error?: string; success?: string; savedId?: number };
function refreshAppointments(clientId: number) {
  for (const path of ["/admin", "/admin/clientes", "/admin/agenda", `/admin/clientes/${clientId}`]) revalidatePath(path);
}
export async function scheduleClientAppointment(clientId: number, _state: AppointmentState, form: FormData): Promise<AppointmentState> {
  const access = await getAccessContext();
  try {
    const input = parseAppointment(form);
    const saved = await prisma.$transaction(tx => createAppointment(tx, clientId, input, access));
    refreshAppointments(clientId);
    return { savedId: saved.id, success: "Atendimento agendado e registrado na linha do tempo. O lembrete aparecerá no CRM no dia marcado." };
  } catch (error) {
    return { error: error instanceof AppointmentError ? error.message : (error as { code?: string }).code === "P2002" ? "Já existe um agendamento para este cliente nesse horário." : "Não foi possível agendar. Seus dados continuam na tela; tente novamente." };
  }
}
export async function finishClientAppointment(clientId: number, appointmentId: number, _state: AppointmentState, form: FormData): Promise<AppointmentState> {
  const access = await getAccessContext();
  try {
    await prisma.$transaction(tx => closeAppointment(tx, clientId, appointmentId, String(form.get("outcome")), String(form.get("result") ?? ""), access));
    refreshAppointments(clientId);
    return { success: "Agendamento atualizado na linha do tempo." };
  } catch (error) {
    return { error: error instanceof AppointmentError ? error.message : "Não foi possível atualizar o agendamento. Tente novamente." };
  }
}
