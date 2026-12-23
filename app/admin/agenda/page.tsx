import Link from "next/link";
import { getAccessContext } from "../../../lib/admin/access";
import AppointmentAgenda from "../AppointmentAgenda";
export const dynamic = "force-dynamic";
export default async function AgendaPage() {
  const access = await getAccessContext();
  return <main className="min-h-screen bg-[#050505] px-6 py-10 text-white"><div className="mx-auto max-w-5xl">
    <Link href="/admin" className="text-amber-400 underline">Voltar para a administração</Link>
    <AppointmentAgenda access={access} full />
  </div></main>;
}
