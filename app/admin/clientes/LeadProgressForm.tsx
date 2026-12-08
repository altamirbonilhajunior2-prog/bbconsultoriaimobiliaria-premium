"use client";

import { useActionState, useState } from "react";
import { leadStatusLabels, type LeadProgressStatus } from "../../../lib/clients/lead-progress";
import { updatePortalLeadAction } from "./actions";

export default function LeadProgressForm({ leadId, initialStatus, initialNotes, version }: {
  leadId: number; initialStatus: LeadProgressStatus; initialNotes: string | null; version: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [result, action, pending] = useActionState(updatePortalLeadAction, { error: "" });
  return <form action={action}>
    <input type="hidden" name="leadId" value={leadId} />
    <input type="hidden" name="version" value={version} />
    <div className="grid gap-4 sm:grid-cols-[190px_1fr]">
      <label><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Etapa comercial</span>
        <select name="status" value={status} onChange={e => setStatus(e.target.value as LeadProgressStatus)} disabled={pending}
          className="min-h-12 w-full border border-white/15 bg-[#111] px-3 text-sm text-white outline-none focus:border-amber-500">
          {Object.entries(leadStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">Observações</span>
        <textarea name="notes" value={notes} onChange={e => setNotes(e.target.value)} readOnly={pending} maxLength={20000} rows={3}
          className="w-full resize-y border border-white/15 bg-[#111] px-3 py-3 text-sm leading-6 text-white outline-none focus:border-amber-500"
          placeholder="Registre o andamento do atendimento." />
      </label>
    </div>
    <button type="submit" disabled={pending} className="mt-4 inline-flex min-h-11 items-center justify-center border border-amber-500 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400 transition hover:bg-amber-500 hover:text-black disabled:opacity-50">
      {pending ? "Salvando..." : "Salvar atendimento"}
    </button>
    {pending && <p role="status" className="mt-3 text-sm text-zinc-400">Salvando atendimento...</p>}
    {result.error && <p role="alert" className="mt-3 text-sm text-red-300">{result.error}</p>}
  </form>;
}
