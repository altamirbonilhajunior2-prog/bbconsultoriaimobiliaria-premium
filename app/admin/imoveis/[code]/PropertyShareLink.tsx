"use client";

import { useRef, useState } from "react";

type Props = { code: string; title: string; published: boolean };

export default function PropertyShareLink({ code, title, published }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState("");
  const url = `https://www.bbconsultoriaimoveis.com.br/imovel/${encodeURIComponent(code.toLowerCase())}`;
  const message = `Olá! Confira este imóvel da B&B: ${title}.\nReferência: ${code}.\n${url}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("Link copiado! Agora é só colar na conversa com o cliente.");
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setFeedback("Selecione e copie o link abaixo para enviar ao cliente.");
    }
  }

  return (
    <section aria-label="Compartilhar imóvel" className="mt-6 border border-amber-500/25 bg-amber-500/5 p-5">
      <h2 className="text-sm font-semibold text-amber-300">Enviar imóvel ao cliente</h2>
      {published ? (
        <>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            O cliente verá as fotos e os detalhes do imóvel no portal, sem precisar entrar no CRM.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={copyLink} className="inline-flex min-h-11 items-center justify-center bg-amber-500 px-5 text-xs font-bold text-black transition hover:bg-amber-400">
              Copiar link do imóvel
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center border border-emerald-500/40 px-5 text-xs font-bold text-emerald-300 transition hover:border-emerald-400">
              Compartilhar no WhatsApp
            </a>
            <a href={`${url}?origem=crm`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center border border-white/20 px-5 text-xs font-semibold text-white transition hover:border-amber-400">
              Ver página do imóvel
            </a>
          </div>
          <label className="mt-4 block text-xs text-zinc-400">
            Link de visualização
            <input ref={inputRef} type="text" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="mt-2 min-h-11 w-full min-w-0 border border-white/15 bg-black/30 px-3 text-sm text-white" />
          </label>
          <p className="mt-3 text-xs leading-5 text-zinc-400">No WhatsApp, escolha o contato e confira a mensagem antes de enviar.</p>
          <p role="status" aria-live="polite" className="mt-2 text-sm text-amber-200">{feedback}</p>
        </>
      ) : (
        <p className="mt-2 text-sm leading-6 text-zinc-400">Este imóvel está fora do portal. O link de visualização ficará disponível quando ele estiver publicado.</p>
      )}
    </section>
  );
}
