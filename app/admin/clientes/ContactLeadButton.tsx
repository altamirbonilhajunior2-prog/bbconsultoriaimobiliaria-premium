"use client";

import { useState, useTransition } from "react";

export default function ContactLeadButton({ onContact }: {
  onContact: () => Promise<{ error?: string }>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return <div>
    <button type="button" disabled={pending} className="inline-flex min-h-11 items-center justify-center bg-amber-500 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-black hover:bg-amber-400 disabled:opacity-50"
      onClick={() => {
        if (!window.confirm("Já realizou o contato? O registro sairá dos leads pendentes e ficará no histórico e na ficha do cliente, mantendo o imóvel de interesse.")) return;
        setError("");
        startTransition(async () => {
          try { const result = await onContact(); setError(result.error ?? ""); }
          catch { setError("Não foi possível registrar. Atualize a página antes de tentar novamente."); }
        });
      }}>
      {pending ? "Registrando..." : "Cliente contatado"}
    </button>
    {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
  </div>;
}
