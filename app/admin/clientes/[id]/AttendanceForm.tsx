"use client";

import { ScheduleAppointment } from "./AppointmentControls";
import { useActionState, useState } from "react";
import { attendanceKinds } from "../../../../lib/clients/attendance";
import { registerAttendance, type AttendanceState } from "./attendance-actions";

export default function AttendanceForm({ clientId }: { clientId: number }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<string>("Conversa");
  const [description, setDescription] = useState("");
  const [eventAt, setEventAt] = useState("");
  const [propertyCode, setPropertyCode] = useState("");
  const [state, action, pending] = useActionState(async (previous: AttendanceState, form: FormData) => {
    const result = await registerAttendance(clientId, previous, form);
    if (result.savedId) { setDescription(""); setEventAt(""); setPropertyCode(""); }
    return result;
  }, {});
  const field = "mt-2 min-h-12 w-full border border-white/20 bg-[#111] px-3 py-3 text-sm text-white outline-none focus:border-amber-400";
  return <article id="registrar-atendimento" className="border border-amber-500/20 bg-[#0a0a0a] p-6 lg:p-8">
    <h2 className="font-serif text-3xl">Atendimentos</h2>
    <p className="mt-3 text-sm leading-7 text-zinc-400">Registre conversas, retornos e acompanhamentos no histórico deste cliente.</p>
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="attendance-fields" disabled={pending}
      className="mt-5 min-h-12 border border-amber-500 px-5 text-sm font-bold text-amber-400 hover:bg-amber-500 hover:text-black disabled:opacity-50">
      {open ? "Fechar registro" : "Registrar atendimento"}
    </button>
    <ScheduleAppointment clientId={clientId} />
    {open && <form id="attendance-fields" action={action} className="mt-6 space-y-5">
      <label className="block text-sm text-zinc-300">Tipo de atendimento
        <select name="kind" value={kind} onChange={e => setKind(e.target.value)} className={field} disabled={pending}>
          {attendanceKinds.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      <label className="block text-sm text-zinc-300">Relato do atendimento *
        <textarea name="description" required maxLength={5000} rows={4} value={description} onChange={e => setDescription(e.target.value)}
          placeholder="O que foi conversado, retorno da cliente e próximos passos combinados." className={field} disabled={pending} />
      </label>
      <label className="block text-sm text-zinc-300">Data e hora (opcional, horário de Brasília)
        <input type="datetime-local" name="eventAt" value={eventAt} onChange={e => setEventAt(e.target.value)} className={field} disabled={pending} />
        <span className="mt-2 block text-xs text-zinc-500">Deixe em branco para registrar o momento atual.</span>
      </label>
      <label className="block text-sm text-zinc-300">Código do imóvel (opcional)
        <input name="propertyCode" maxLength={30} value={propertyCode} onChange={e => setPropertyCode(e.target.value)} placeholder="Ex.: BBA023 ou BBA 023" className={field} disabled={pending} />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      <button type="submit" disabled={pending} className="min-h-12 bg-amber-500 px-5 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-50">
        {pending ? "Salvando…" : "Salvar na linha do tempo"}
      </button>
    </form>}
    {state.savedId && <p role="status" className="mt-4 text-sm text-emerald-300">Atendimento registrado na linha do tempo.</p>}
  </article>;
}
