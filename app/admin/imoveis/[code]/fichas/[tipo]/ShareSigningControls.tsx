"use client";

import { useEffect, useState } from "react";
import { readSheet } from "../../../../../../lib/pdf/sheet-model";
import { createSigningLink, listSigningLinks, revokeSigningLink } from "./signing-actions";

export default function ShareSigningControls({ code, kind }: { code: string; kind: string }) {
  const [url, setUrl] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const [links, setLinks] = useState<Awaited<ReturnType<typeof listSigningLinks>>>([]);
  useEffect(() => { listSigningLinks(code, kind).then(setLinks).catch(() => setMessage("Não foi possível carregar os links. Atualize a página.")); }, [code, kind]);
  async function generate() {
    const article = document.querySelector<HTMLElement>("form .print-sheet");
    if (!article) return;
    setBusy(true); setMessage("");
    try {
      const result = await createSigningLink(code, kind, readSheet(article, code));
      if (result.error || !result.token) throw new Error(result.error || "Não foi possível gerar o link.");
      setUrl(`${window.location.origin}/assinar?tipo=${encodeURIComponent(kind)}&ref=${encodeURIComponent(code.toUpperCase())}#${result.token}`);
      setLinks(await listSigningLinks(code, kind));
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Não foi possível gerar o link."); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true); setMessage("");
    try { await revokeSigningLink(id); setUrl(""); setLinks(await listSigningLinks(code, kind)); }
    catch { setMessage("Não foi possível revogar. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <aside className="mx-auto mb-5 max-w-[210mm] rounded-lg border border-amber-400 bg-amber-50 p-4 text-zinc-950 print:hidden">
    <h2 className="font-bold">Preencher e assinar no celular ou tablet</h2>
    <p className="mt-2 text-sm">Gere o link e envie pelo WhatsApp. No celular, preencha a ficha, confira os dados e colha as assinaturas com o dedo. Ao concluir, baixe o PDF assinado, sem entrar no CRM nem instalar aplicativo.</p>
    <button type="button" disabled={busy} onClick={generate} className="mt-3 min-h-12 rounded bg-black px-5 text-sm font-bold text-white disabled:opacity-50">{busy ? "Aguarde…" : "Gerar link para preencher e assinar"}</button>
    {url && <div className="mt-4 space-y-3"><label className="block text-sm">Link exclusivo (válido por 7 dias)<input readOnly value={url} onFocus={e => e.currentTarget.select()} className="mt-2 min-h-12 w-full rounded border border-zinc-400 bg-white px-3 text-sm" /></label>
      <div className="flex flex-wrap gap-3"><button type="button" className="min-h-12 rounded border border-zinc-500 px-4 text-sm" onClick={async () => { try { await navigator.clipboard.writeText(url); setMessage("Link copiado."); } catch { setMessage("Selecione o link acima e copie."); } }}>Copiar link</button>
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center rounded bg-amber-500 px-4 text-sm font-bold">Abrir ficha para preencher e assinar</a></div>
      <p className="text-sm">Quem tiver este link poderá preencher e assinar esta cópia. Os dados preenchidos ficam no documento assinado; não alteram os cadastros nem as etapas comerciais do CRM. Requer conexão com a internet.</p>
    </div>}
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    {links.length > 0 && <details className="mt-4"><summary className="cursor-pointer py-2 text-sm font-semibold">Links e PDFs desta ficha</summary><ul className="space-y-3 text-sm">{links.map(link => <li key={link.id} className="flex flex-wrap items-center gap-3 border-t border-amber-200 pt-3">
      <span>{new Date(link.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} — {link.completedAt ? "Assinada" : "Aguardando assinaturas"}{link.revokedAt ? " · Link revogado" : new Date(link.expiresAt) < new Date() ? " · Link expirado" : ""}</span>
      {link.completedAt && <a href={`/api/admin/fichas-assinadas/${link.id}`} className="min-h-11 py-3 font-bold underline">Baixar PDF assinado</a>}
      {!link.revokedAt && <button type="button" disabled={busy} onClick={() => revoke(link.id)} className="min-h-11 px-3 underline">Revogar link</button>}
    </li>)}</ul></details>}
  </aside>;
}
