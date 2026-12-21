"use client";

import { greetingForTime } from "../../../lib/clients/lead-greeting";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { initialAttendanceNote } from "../../../lib/clients/initial-attendance";
import { confirmInitialAttendance } from "./initial-attendance-actions";

export default function InitialWhatsAppLink({ href, className, leadId }: { href: string; className: string; leadId?: number }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  function refreshGreeting(link: HTMLAnchorElement) {
    const url = new URL(link.href);
    const message = url.searchParams.get("text");
    if (!message) return;
    // Refresh only the greeting, even if this CRM tab has been open for hours.
    url.searchParams.set("text", message.replace(/^(Olá[^\n]*?! )(?:Bom dia|Boa tarde|Boa noite)(, tudo bem\?)/, `$1${greetingForTime()}$2`));
    link.href = url.toString();
    return url.searchParams.get("text")!;
  }
  function openAttendance(link: HTMLAnchorElement) {
    const prepared = refreshGreeting(link);
    if (leadId && prepared) { setMessage(prepared); setError(""); }
  }
  function confirm() {
    if (!leadId || !message?.trim() || pending) return;
    const form = new FormData();
    form.set("message", message);
    form.set("confirmed", "yes");
    startTransition(async () => {
      try {
        const result = await confirmInitialAttendance(leadId, form);
        if (result.error) { setError(result.error); return; }
        if (result.clientId) router.push(`/admin/clientes/${result.clientId}#registrar-atendimento`);
      } catch {
        setError("Não foi possível salvar. A mensagem continua aqui; tente novamente.");
      }
    });
  }
  return <div>
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}
    title="Abrir WhatsApp com a mensagem personalizada para revisar e enviar"
    onClick={event => openAttendance(event.currentTarget)}
    onAuxClick={event => { if (event.button === 1) openAttendance(event.currentTarget); }}
    onContextMenu={event => openAttendance(event.currentTarget)}>Atender cliente</a>
    {message !== null && <section aria-label="Confirmar mensagem inicial" className="mt-4 space-y-3 border border-amber-500/40 bg-[#111] p-4 text-sm text-white">
      <p className="font-semibold text-amber-300">Enviou a mensagem pelo WhatsApp?</p>
      <p className="text-xs leading-5 text-zinc-300">Depois de enviar, confirme abaixo para salvar o atendimento. Abrir o WhatsApp não registra o envio.</p>
      <p>{initialAttendanceNote}</p>
      <label className="block text-xs text-zinc-300">Mensagem enviada — se você alterou no WhatsApp, ajuste aqui também.
        <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={5000} rows={7} disabled={pending}
          className="mt-2 w-full border border-white/20 bg-black p-3 text-sm text-white outline-none focus:border-amber-400" />
      </label>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={confirm} disabled={pending || !message.trim()} className="min-h-11 bg-amber-500 px-4 font-bold text-black disabled:opacity-50">
          {pending ? "Salvando…" : "Mensagem enviada — salvar atendimento"}
        </button>
        <button type="button" onClick={() => { setMessage(null); setError(""); }} disabled={pending} className="min-h-11 border border-white/30 px-4 disabled:opacity-50">Ainda não enviei</button>
      </div>
    </section>}
  </div>;
}
