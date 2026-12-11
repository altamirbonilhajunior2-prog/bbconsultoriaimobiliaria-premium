"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAgent, getAgentInvitation } from "./team-actions";

type Props = {
  id: number; name: string; pendingInvitation: boolean; linked: boolean;
  replacements: { id: number; name: string }[];
};
export default function AgentControls({ id, name, pendingInvitation, linked, replacements }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [opened, setOpened] = useState(false);
  const [busy, start] = useTransition();
  const router = useRouter();
  return <div className="flex flex-col gap-3">
    {pendingInvitation && <button type="button" disabled={busy} className="min-h-11 border border-amber-500 px-4 text-xs text-amber-400 disabled:opacity-50" onClick={() => start(async () => {
      const result = await getAgentInvitation(id);
      if (result.error) setError(result.error);
      else { setError(""); setLink(`${window.location.origin}/convite-corretor#${result.token}`); }
    })}>Gerar convite</button>}
    {link && <label className="max-w-64 text-xs text-zinc-300">Envie este link ao corretor. Válido por 48 horas.
      <input aria-label={`Link de convite de ${name}`} readOnly value={link} onFocus={e => e.target.select()} className="mt-2 w-full border border-white/30 bg-black p-2 text-white" />
      <button type="button" className="mt-2 underline" onClick={async () => { try { await navigator.clipboard.writeText(link); } catch { setError("Selecione o link acima e copie."); } }}>Copiar link</button>
    </label>}
    <button type="button" className="min-h-11 border border-red-400/60 px-4 text-xs text-red-300" onClick={() => { setError(""); setOpened(true); dialog.current?.showModal(); }}>Excluir corretor</button>
    {!opened && error && <p role="alert" className="max-w-64 text-sm text-red-300">{error}</p>}
    <dialog ref={dialog} aria-labelledby={`delete-agent-${id}`} className="m-auto w-[calc(100%-2rem)] max-w-lg border border-amber-500 bg-[#111] p-6 text-white backdrop:bg-black/75" onClose={() => setOpened(false)} onCancel={e => { if (busy) e.preventDefault(); }}>
      <h2 id={`delete-agent-${id}`} className="text-xl font-semibold">Excluir corretor</h2>
      <p className="mt-4">Excluir o cadastro de <strong>{name}</strong> e remover seu acesso ao CRM?</p>
      <p className="mt-3 text-sm text-zinc-300">Imóveis, clientes, atendimentos, visitas, propostas e assinaturas serão preservados. O vínculo com o corretor excluído será removido do histórico, sem atribuir a autoria a outra pessoa.</p>
      <form className="mt-5 space-y-4" onSubmit={e => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const result = await deleteAgent(id, data.get("replacement") ? Number(data.get("replacement")) : null, data.get("confirm") === "on");
          if (result.error) setError(result.error);
          else { dialog.current?.close(); router.refresh(); }
        });
      }}>
        {linked && <label className="block text-sm">Novo responsável pelos cadastros vinculados
          <select name="replacement" required disabled={busy} className="mt-2 min-h-12 w-full border border-white/30 bg-black p-2">
            <option value="">Selecione um responsável</option>
            {replacements.filter(a => a.id !== id).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>}
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="confirm" required disabled={busy} />Confirmo a exclusão deste corretor.</label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} className="min-h-11 border border-white/30 px-5" onClick={() => { setError(""); dialog.current?.close(); }}>Cancelar</button>
          <button type="submit" disabled={busy || (linked && replacements.filter(a => a.id !== id).length === 0)} className="min-h-11 bg-red-700 px-5 disabled:opacity-50">{busy ? "Excluindo…" : "Confirmar exclusão"}</button>
        </div>
      </form>
    </dialog>
  </div>;
}
