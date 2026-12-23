import Link from "next/link";
import { prisma } from "../../lib/prisma";
import { appointmentDate, appointmentDayBounds, appointmentReminder, clientAppointmentScope, type AppointmentAccess } from "../../lib/clients/appointments";
import AgendaRefresh from "./AgendaRefresh";

export default async function AppointmentAgenda({ access, full = false }: { access: AppointmentAccess; full?: boolean }) {
  const where = { status: "PENDENTE", client: clientAppointmentScope(access) };
  const now = new Date();
  const { start, end } = appointmentDayBounds(now);
  const [appointments, count, today, overdue] = await Promise.all([
    prisma.clientAppointment.findMany({ where, orderBy: [{ scheduledAt: "asc" }, { id: "asc" }], ...(full ? {} : { take: 5 }), select: { id: true, scheduledAt: true, notes: true, client: { select: { id: true, name: true } } } }),
    prisma.clientAppointment.count({ where }),
    prisma.clientAppointment.count({ where: { ...where, scheduledAt: { gte: start, lt: end } } }),
    prisma.clientAppointment.count({ where: { ...where, scheduledAt: { lt: start } } }),
  ]);
  return <section className="my-8 border border-amber-500/30 bg-[#0a0a0a] p-6" aria-label="Lembretes de atendimento">
    <AgendaRefresh />
    <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="font-serif text-3xl">Atendimentos agendados</h2><Link href="/admin/agenda" className="text-sm text-amber-400 underline">Ver agenda ({count})</Link></div>
    <p className="mt-2 text-sm text-zinc-400">Horário de Brasília. Os lembretes de hoje e os atrasados permanecem aqui até serem concluídos ou cancelados.</p>
    {(today > 0 || overdue > 0) && <Link href="/admin/agenda" className="mt-4 block border border-amber-400 bg-amber-500/10 p-4 text-sm font-bold text-amber-300">{today} atendimento(s) para hoje · {overdue} em atraso — abrir agenda</Link>}
    {appointments.length === 0 ? <p className="mt-5 text-sm text-zinc-400">Nenhum atendimento pendente. Para agendar, abra a ficha do cliente.</p> : <ul className="mt-5 space-y-4">{appointments.map(item => {
      const label = appointmentReminder(item.scheduledAt, now);
      return <li key={item.id} className={`border p-4 ${label === "Agendado" ? "border-white/15" : "border-amber-400 bg-amber-500/10"}`}>
        <div className="flex flex-wrap gap-3"><strong>{item.client.name}</strong><span className="text-sm text-amber-300">{label} · {appointmentDate(item.scheduledAt)}</span></div>
        {item.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-zinc-300">{item.notes}</p>}
        <Link href={`/admin/clientes/${item.client.id}#agendamento-${item.id}`} className="mt-3 inline-block min-h-11 py-2 text-sm font-bold text-amber-400 underline">Abrir atendimento</Link>
      </li>;
    })}</ul>}
  </section>;
}
