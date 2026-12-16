"use client";

import { useState } from "react";

export default function PublicPropertyShare({ code, title }: { code: string; title: string }) {
  const [feedback, setFeedback] = useState("");
  const [showLink, setShowLink] = useState(false);
  const url = `https://www.bbconsultoriaimoveis.com.br/imovel/${encodeURIComponent(code.toLowerCase())}`;
  const message = `Olá! Confira este imóvel da B&B: ${title}.\nReferência: ${code}.\n${url}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setShowLink(false);
      setFeedback("Link copiado! Agora é só colar na conversa.");
    } catch {
      setShowLink(true);
      setFeedback("Selecione e copie o link abaixo.");
    }
  }

  return (
    <section aria-label="Compartilhar imóvel" className="mt-5">
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={copyLink} className="inline-flex min-h-11 items-center justify-center border border-amber-500/50 px-4 py-2 text-xs font-semibold text-amber-300 transition hover:border-amber-400">
          Copiar link
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center border border-white/20 px-4 py-2 text-xs font-semibold text-white transition hover:border-amber-400">
          Compartilhar no WhatsApp
        </a>
      </div>
      <p role="status" aria-live="polite" className={feedback ? "mt-3 text-sm text-amber-200" : "sr-only"}>{feedback}</p>
      {showLink && (
        <label className="mt-3 block text-xs text-zinc-400">
          Link do imóvel
          <input type="text" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="mt-2 min-h-11 w-full min-w-0 border border-white/20 bg-black px-3 text-sm text-white" />
        </label>
      )}
    </section>
  );
}
