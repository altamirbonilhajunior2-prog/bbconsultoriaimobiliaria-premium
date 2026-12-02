"use client";

import { useEffect, useRef, useState } from "react";
import type { SheetItem, SheetModel } from "../../lib/pdf/sheet-model";
import { requiredSignatures, type SigningKind } from "../../lib/signing/model";
import SigningCanvas from "./SigningCanvas";

type Ficha = { model: SheetModel; kind: SigningKind; completed: boolean; expiresAt: string };
function display(item: SheetItem) {
  if (item.kind === "checkbox") return item.checked ? "Sim" : "Não";
  if (item.kind === "select" || item.kind === "radio") return item.options?.find(o => o.value === item.value)?.label || "Não informado";
  return item.value || "Não informado";
}
export default function SigningPage() {
  const token = useRef("");
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [signatures, setSignatures] = useState<Record<string, string>>({});
  const [pdfUrl, setPdfUrl] = useState("");
  useEffect(() => {
    token.current = window.location.hash.slice(1);
    let current = true;
    async function load() {
      try {
        const response = await fetch("/api/assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, action: "read" }), cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (current) setFicha(data);
      } catch (cause) { if (current) setError(cause instanceof Error ? cause.message : "Não foi possível abrir a ficha."); }
      finally { if (current) setLoading(false); }
    }
    void load(); return () => { current = false; };
  }, []);
  useEffect(() => () => { if (pdfUrl) URL.revokeObjectURL(pdfUrl); }, [pdfUrl]);
  useEffect(() => {
    if (!Object.values(signatures).some(Boolean) || ficha?.completed) return;
    const prevent = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", prevent); return () => window.removeEventListener("beforeunload", prevent);
  }, [signatures, ficha?.completed]);
  async function preparePdf() {
    const response = await fetch("/api/assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, action: "download" }), cache: "no-store" });
    if (!response.ok) throw new Error((await response.json()).error);
    setPdfUrl(URL.createObjectURL(await response.blob()));
  }
  async function finish() {
    if (!ficha) return;
    setBusy(true); setError("");
    try {
      if (!ficha.completed) {
        const response = await fetch("/api/assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, action: "complete", signatures, confirmed }), cache: "no-store" });
        const data = await response.json(); if (!response.ok) throw new Error(data.error);
        setFicha({ ...ficha, completed: true });
      }
      await preparePdf();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível salvar. Tente novamente."); }
    finally { setBusy(false); }
  }
  const pads = ficha?.model.sections.flatMap(s => s.items).filter(i => i.kind === "signature") || [];
  const ready = ficha && confirmed && requiredSignatures[ficha.kind].every(name => signatures[name]);
  return <main className="min-h-screen bg-zinc-100 px-4 py-6 text-zinc-900 sm:px-6">
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="rounded-xl bg-black p-6 text-white"><p className="text-sm font-bold tracking-widest text-amber-400">B&B CONSULTORIA IMOBILIÁRIA</p><h1 className="mt-3 text-3xl font-semibold">{ficha?.model.title || "Assinar ficha"}</h1>{ficha && <p className="mt-2">Imóvel {ficha.model.code}</p>}</header>
      {loading && <p role="status">Abrindo ficha…</p>}
      {ficha && <>
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4">{ficha.completed ? "Assinaturas concluídas. O PDF está guardado e pode ser baixado novamente." : "Confira os dados abaixo. Cliente e corretor assinam nos respectivos quadros, neste mesmo aparelho."}</p>
        <div className="rounded-xl bg-white p-5 shadow-sm sm:p-8">
          {ficha.model.sections.map((section, index) => {
            const items = section.items.filter(i => i.kind !== "signature");
            return items.length ? <section key={index} className="mb-7"><h2 className="mb-4 border-b border-amber-500 pb-2 text-lg font-semibold">{section.title}</h2><dl className="grid gap-4 sm:grid-cols-2">{items.map((item, n) => <div key={n} className={item.wide || item.multiline ? "sm:col-span-2" : ""}><dt className="text-sm font-medium text-zinc-600">{item.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{display(item)}</dd></div>)}</dl></section> : null;
          })}
          {ficha.model.notes?.map((note, i) => <p key={i} className="mt-4 whitespace-pre-wrap text-sm leading-6">{note}</p>)}
        </div>
        {!ficha.completed && <fieldset disabled={busy} inert={busy} className="space-y-7 rounded-xl bg-white p-5 shadow-sm sm:p-8"><legend className="sr-only">Assinaturas</legend>
          <h2 className="text-xl font-semibold">Assinaturas</h2>
          {pads.map(item => <SigningCanvas key={item.name} label={`${item.label}${requiredSignatures[ficha.kind].includes(item.name) ? " *" : " (opcional)"}`} onChange={png => setSignatures(current => ({ ...current, [item.name]: png }))} />)}
          <label className="flex min-h-12 items-start gap-3 text-sm leading-6"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />Cliente e corretor conferiram os dados e autorizaram a gravação das respectivas assinaturas nesta ficha.</label>
          <p className="text-sm text-zinc-600">Ao concluir, os dados e as assinaturas serão guardados juntos no PDF. Para corrigir os dados, solicite uma nova ficha antes de assinar.</p>
        </fieldset>}
        <div className="rounded-xl bg-white p-5 shadow-sm">
          {pdfUrl ? <a href={pdfUrl} download={`ficha-${ficha.kind}-${ficha.model.code}-assinada.pdf`} className="flex min-h-14 items-center justify-center rounded-lg bg-amber-500 px-5 font-bold text-black">Baixar PDF assinado</a> : <button type="button" onClick={finish} disabled={busy || (!ficha.completed && !ready)} className="min-h-14 w-full rounded-lg bg-amber-500 px-5 font-bold text-black disabled:opacity-50">{busy ? "Preparando PDF…" : ficha.completed ? "Preparar PDF para baixar" : "Concluir assinaturas e preparar PDF"}</button>}
          {!ficha.completed && !ready && <p className="mt-3 text-sm text-zinc-600">Preencha as duas assinaturas obrigatórias (*) e confirme a conferência dos dados.</p>}
          {ficha.completed && <p role="status" className="mt-3 text-sm text-emerald-800">Ficha assinada salva. Use o botão para guardar uma cópia no aparelho.</p>}
        </div>
        <p className="text-sm text-zinc-600">Link disponível até {new Date(ficha.expiresAt).toLocaleDateString("pt-BR")}. Guarde o PDF antes dessa data.</p>
      </>}
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{error}</p>}
      {!loading && !ficha && <button type="button" className="min-h-12 underline" onClick={() => window.location.reload()}>Tentar abrir novamente</button>}
    </div>
  </main>;
}
