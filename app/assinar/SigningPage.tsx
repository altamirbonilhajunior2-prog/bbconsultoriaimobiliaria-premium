"use client";

import { useEffect, useRef, useState } from "react";
import type { SheetItem, SheetModel } from "../../lib/pdf/sheet-model";
import { applySigningValues, isEditableSigningItem, requiredSignatures, signingValues, type SigningKind } from "../../lib/signing/model";
import SigningCanvas from "./SigningCanvas";
import SigningFields from "./SigningFields";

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
  const [reviewing, setReviewing] = useState(false);
  const [dirty, setDirty] = useState(false);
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
    if ((!dirty && !Object.values(signatures).some(Boolean)) || ficha?.completed) return;
    const prevent = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", prevent); return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty, signatures, ficha?.completed]);
  function changeField(name: string, value: string | boolean) {
    setFicha(current => current && ({ ...current, model: { ...current.model, sections: current.model.sections.map(section => ({ ...section, items: section.items.map(item => item.name === name && isEditableSigningItem(item) ? { ...item, ...(typeof value === "boolean" ? { checked: value } : { value }) } : item) })) } }));
    setDirty(true); setError(""); setConfirmed(false);
  }
  function review() {
    if (!ficha) return;
    try {
      applySigningValues(ficha.model, ficha.kind, signingValues(ficha.model));
      setError(""); setReviewing(true); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Confira os dados da ficha."); }
  }
  function editAgain() {
    setReviewing(false); setConfirmed(false); setSignatures({}); setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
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
        const response = await fetch("/api/assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, action: "complete", values: signingValues(ficha.model), signatures, confirmed }), cache: "no-store" });
        const data = await response.json(); if (!response.ok) throw new Error(data.error);
        // Reload the authoritative copy, including when another tab completed first.
        const savedResponse = await fetch("/api/assinatura", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: token.current, action: "read" }), cache: "no-store" });
        const saved = await savedResponse.json();
        if (!savedResponse.ok) throw new Error(saved.error);
        setFicha(saved);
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
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4">{ficha.completed ? "Assinaturas concluídas. O PDF está guardado e pode ser baixado novamente." : reviewing ? "2. Confira os dados e assine. Cliente e corretor usam os respectivos quadros neste mesmo aparelho." : "1. Preencha a ficha. Depois, confira os dados, assine com o dedo e baixe o PDF assinado. Não é necessário instalar aplicativo."}</p>
        <form onSubmit={e => { e.preventDefault(); review(); }} className="rounded-xl bg-white p-5 shadow-sm sm:p-8">
          {ficha.model.sections.map((section, index) => {
            const items = section.items.filter(i => i.kind !== "signature");
            return items.length ? <section key={index} className="mb-7"><h2 className="mb-4 border-b border-amber-500 pb-2 text-lg font-semibold">{section.title}</h2><div className="grid gap-4 sm:grid-cols-2">{items.map((item, n) => <div key={n} className={item.wide || item.multiline ? "sm:col-span-2" : ""}>{!reviewing && !ficha.completed && isEditableSigningItem(item) ? <SigningFields item={item} kind={ficha.kind} onChange={value => changeField(item.name, value)} /> : <dl><dt className="text-sm font-medium text-zinc-600">{item.label}</dt><dd className="mt-1 whitespace-pre-wrap break-words">{display(item)}</dd></dl>}</div>)}</div></section> : null;
          })}
          {ficha.model.notes?.map((note, i) => <p key={i} className="mt-4 whitespace-pre-wrap text-sm leading-6">{note}</p>)}
          {!ficha.completed && !reviewing && <><p className="mb-4 text-sm text-zinc-600">Campos com * são obrigatórios. Os dados serão salvos ao concluir as assinaturas. Mantenha esta página aberta até terminar.</p><button type="submit" className="min-h-14 w-full rounded-lg bg-amber-500 px-5 font-bold text-black">Conferir dados e assinar</button></>}
        </form>
        {!ficha.completed && reviewing && <fieldset disabled={busy} inert={busy} className="space-y-7 rounded-xl bg-white p-5 shadow-sm sm:p-8"><legend className="sr-only">Assinaturas</legend>
          <h2 className="text-xl font-semibold">Assinaturas</h2>
          {pads.map(item => <SigningCanvas key={item.name} label={`${item.label}${requiredSignatures[ficha.kind].includes(item.name) ? " *" : " (opcional)"}`} onChange={png => setSignatures(current => ({ ...current, [item.name]: png }))} />)}
          <label className="flex min-h-12 items-start gap-3 text-sm leading-6"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />Cliente e corretor conferiram os dados e autorizaram a gravação das respectivas assinaturas nesta ficha.</label>
          <p className="text-sm text-zinc-600">Ao concluir, os dados e as assinaturas serão guardados juntos no PDF. Voltar para editar limpa as assinaturas desta tela, para que todos assinem os dados corrigidos.</p>
          <button type="button" onClick={editAgain} className="min-h-12 rounded border border-zinc-500 px-4 underline">Voltar para editar os dados</button>
        </fieldset>}
        {(reviewing || ficha.completed) && <div className="rounded-xl bg-white p-5 shadow-sm">
          {pdfUrl ? <a href={pdfUrl} download={`ficha-${ficha.kind}-${ficha.model.code}-assinada.pdf`} className="flex min-h-14 items-center justify-center rounded-lg bg-amber-500 px-5 font-bold text-black">Baixar PDF assinado</a> : <button type="button" onClick={finish} disabled={busy || (!ficha.completed && !ready)} className="min-h-14 w-full rounded-lg bg-amber-500 px-5 font-bold text-black disabled:opacity-50">{busy ? "Preparando PDF…" : ficha.completed ? "Preparar PDF para baixar" : "Concluir assinaturas e preparar PDF"}</button>}
          {!ficha.completed && !ready && <p className="mt-3 text-sm text-zinc-600">Preencha as duas assinaturas obrigatórias (*) e confirme a conferência dos dados.</p>}
          {ficha.completed && <p role="status" className="mt-3 text-sm text-emerald-800">Ficha assinada salva. Use o botão para guardar uma cópia no aparelho.</p>}
        </div>}
        <p className="text-sm text-zinc-600">Link disponível até {new Date(ficha.expiresAt).toLocaleDateString("pt-BR")}. Requer internet. Esta ficha não altera os cadastros nem as etapas comerciais do CRM. Guarde o PDF antes dessa data.</p>
      </>}
      {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{error}</p>}
      {!loading && !ficha && <button type="button" className="min-h-12 underline" onClick={() => window.location.reload()}>Tentar abrir novamente</button>}
    </div>
  </main>;
}
