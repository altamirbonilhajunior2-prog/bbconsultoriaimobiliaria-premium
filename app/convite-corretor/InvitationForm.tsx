"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { acceptBrokerInvitation } from "./actions";

export default function InvitationForm() {
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, start] = useTransition();
  const field = "mt-2 min-h-12 w-full border border-white/30 bg-black px-3 text-white";
  if (done) return <div role="status" className="mt-8 space-y-5"><p>Seu acesso foi criado. Entre com seu e-mail e a senha que você definiu.</p><Link className="inline-flex min-h-12 items-center bg-amber-400 px-6 text-black" href="/login-admin">Entrar no CRM</Link></div>;
  return <form className="mt-8 space-y-5" onSubmit={e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const token = window.location.hash.slice(1);
    start(async () => {
      try {
        const result = await acceptBrokerInvitation(token, String(data.get("email") ?? ""), String(data.get("password") ?? ""), String(data.get("confirmation") ?? ""));
        if (result.error) setError(result.error);
        else { window.history.replaceState(null, "", window.location.pathname); setDone(true); }
      } catch { setError("Não foi possível concluir. Confira a conexão e tente novamente."); }
    });
  }}>
    <p className="text-sm text-zinc-300">Informe seu e-mail e crie sua senha individual. Os administradores poderão gerenciar seu cadastro, mas não visualizar sua senha.</p>
    <label className="block">Seu e-mail<input className={field} name="email" type="email" maxLength={180} autoComplete="username" required disabled={busy} /></label>
    <label className="block">Crie sua senha<input className={field} name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} /></label>
    <p className="text-xs text-zinc-400">Use pelo menos 12 caracteres, com maiúscula, minúscula, número e símbolo.</p>
    <label className="block">Confirme sua senha<input className={field} name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} /></label>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <button disabled={busy} className="min-h-12 bg-amber-400 px-6 font-semibold text-black disabled:opacity-50">{busy ? "Criando acesso…" : "Criar meu acesso"}</button>
  </form>;
}
