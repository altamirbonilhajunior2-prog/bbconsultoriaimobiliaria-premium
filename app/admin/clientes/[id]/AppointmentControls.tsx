"use client";

import { useActionState, useState } from "react";
import { scheduleClientAppointment, finishClientAppointment, type AppointmentState } from "./appointment-actions";
const button = "min-h-12 border border-amber-500 px-5 py-3 text-sm font-bold text-amber-400 hover:bg-amber-500 hover:text-black disabled:opacity-50";
const field = "mt-2 w-full min-w-0 border border-white/20 bg-[#111] px-3 py-3 text-sm text-white focus:border-amber-400";

export function ScheduleAppointment({ clientId }: { clientId: number }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [state, action, pending] = useActionState(async (previous: AppointmentState, form: FormData) => {
    const response = await scheduleClientAppointment(clientId, previous, form);
    if (response.savedId) { setDate(""); setNotes(""); setOpen(false); }
    return response;
  }, {});
  return <div className="mt-4">
    <button type="button" className={button} aria-expanded={open} aria-controls="schedule-attendance" disabled={pending} onClick={() => setOpen(!open)}>{open ? "Fechar agendamento" : "Agendar atendimento"}</button>
    {open && <form id="schedule-attendance" action={action} className="mt-5 space-y-4">
      <label className="block text-sm">Data e horário de Brasília *<input type="datetime-local" name="scheduledAt" required value={date} onChange={e => setDate(e.target.value)} className={field} disabled={pending} /></label>
      <label className="block text-sm">Observações (opcional)<textarea name="notes" rows={3} maxLength={5000} value={notes} onChange={e => setNotes(e.target.value)} className={field} disabled={pending} placeholder="Ex.: Retomar a conversa sobre o Belle Mont." /></label>
      <p className="text-xs leading-6 text-zinc-400">O lembrete fica no CRM. Nenhuma mensagem será enviada automaticamente ao cliente.</p>
      {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      <button type="submit" className={button} disabled={pending}>{pending ? "Agendando…" : "Salvar agendamento"}</button>
    </form>}
    {state.success && !open && <p role="status" className="mt-3 text-sm text-emerald-300">{state.success}</p>}
  </div>;
}

export function CloseAppointment({ clientId, appointmentId }: { clientId: number; appointmentId: number }) {
  const [outcome, setOutcome] = useState<"REALIZADO" | "CANCELADO" | null>(null);
  const [result, setResult] = useState("");
  const [state, action, pending] = useActionState(finishClientAppointment.bind(null, clientId, appointmentId), {});
  return <div className="mt-3">
    {!outcome ? <div className="flex flex-wrap gap-3">
      <button type="button" className={button} onClick={() => setOutcome("REALIZADO")}>Marcar como realizado</button>
      <button type="button" className="min-h-12 px-3 text-sm text-zinc-300 underline" onClick={() => setOutcome("CANCELADO")}>Cancelar agendamento</button>
    </div> : <form action={action} className="space-y-3">
      <input type="hidden" name="outcome" value={outcome} />
      <p className="text-sm text-zinc-400">Esta baixa vale apenas para este agendamento. Você pode continuar o atendimento e marcar outro retorno.</p>
      <label className="block text-sm">{outcome === "REALIZADO" ? "Resumo do atendimento *" : "Motivo do cancelamento (opcional)"}
        <textarea name="result" required={outcome === "REALIZADO"} maxLength={5000} value={result} onChange={e => setResult(e.target.value)} className={field} disabled={pending} /></label>
      {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      <div className="flex flex-wrap gap-3"><button type="submit" disabled={pending} className={button}>{pending ? "Salvando…" : outcome === "REALIZADO" ? "Confirmar atendimento realizado" : "Confirmar cancelamento"}</button>
      <button type="button" disabled={pending} className="px-3 text-sm underline" onClick={() => setOutcome(null)}>Voltar</button></div>
    </form>}
  </div>;
}
