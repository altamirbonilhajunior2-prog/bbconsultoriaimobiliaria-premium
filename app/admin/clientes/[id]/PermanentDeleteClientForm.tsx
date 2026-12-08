"use client";

import { useActionState, useState } from "react";
import { permanentlyDeleteClientAction } from "./permanent-delete-actions";

export default function PermanentDeleteClientForm({ clientId, name, version }: { clientId: number; name: string; version: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(permanentlyDeleteClientAction, {});
  return <section id="exclusao-definitiva" className="scroll-mt-6 mt-6 border border-red-500/40 p-6">
    <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className="min-h-11 border border-red-500/50 px-5 text-sm font-semibold text-red-300">Excluir cliente</button>
    {open && <form action={action} className="mt-5 space-y-4">
      <h2 className="font-serif text-2xl text-white">Excluir definitivamente {name}?</h2>
      <p className="text-sm leading-6 text-zinc-300">Esta ação não pode ser desfeita. Serão apagados o cadastro e os registros vinculados de contatos, atendimentos, visitas e propostas. Os imóveis e os cadastros de outros clientes não serão excluídos.</p>
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="version" value={version} />
      <label className="block text-sm text-zinc-300">Digite EXCLUIR para confirmar
        <input name="confirmation" required pattern="EXCLUIR" autoComplete="off" disabled={pending} className="mt-2 block min-h-11 w-full border border-white/20 bg-black px-3 text-white" />
      </label>
      <label className="flex items-start gap-3 text-sm text-zinc-300"><input type="checkbox" name="confirmPermanentDeletion" value="sim" required disabled={pending} className="mt-1 h-5 w-5 accent-amber-500" />Confirmo a exclusão definitiva deste cliente e dos registros vinculados. Entendo que não poderão ser restaurados.</label>
      {state.error && <p role="alert" className="text-sm text-red-300">{state.error}</p>}
      <div className="flex flex-wrap gap-4">
        <button type="submit" disabled={pending} className="min-h-11 border border-red-500 bg-red-500/10 px-5 text-sm font-semibold text-red-300 disabled:opacity-50">{pending ? "Excluindo..." : "Confirmar exclusão definitiva"}</button>
        <button type="button" disabled={pending} onClick={() => setOpen(false)} className="min-h-11 px-4 text-sm text-zinc-300 underline">Cancelar</button>
      </div>
    </form>}
  </section>;
}
