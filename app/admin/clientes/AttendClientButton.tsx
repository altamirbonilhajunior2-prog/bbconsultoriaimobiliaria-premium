import { clientWhatsAppUrl } from "../../../lib/clients/whatsapp";

export default function AttendClientButton({ name, phone }: { name: string; phone: string }) {
  const href = clientWhatsAppUrl(name, phone);
  if (!href) return <p className="text-xs text-amber-300">Confira o telefone para iniciar o atendimento pelo WhatsApp.</p>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      title="Abrir WhatsApp com a mensagem inicial preenchida"
      className="inline-flex min-h-11 shrink-0 items-center justify-center border border-emerald-500/40 bg-emerald-500/10 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300 transition hover:bg-emerald-500 hover:text-black">
      Atender cliente
    </a>
  );
}
