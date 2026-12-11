import type { Metadata } from "next";
import InvitationForm from "./InvitationForm";

export const metadata: Metadata = { title: { absolute: "Criar acesso de Corretor | B&B" }, robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function BrokerInvitationPage() {
  return <main className="min-h-screen bg-[#050505] px-6 py-12 text-white"><div className="mx-auto max-w-lg"><p className="text-amber-400">B&B Consultoria Imobiliária</p><h1 className="mt-4 font-serif text-4xl">Acesso de Corretor</h1><InvitationForm /></div></main>;
}
