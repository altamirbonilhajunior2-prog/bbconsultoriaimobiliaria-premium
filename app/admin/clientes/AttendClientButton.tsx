import { clientWhatsAppUrl } from "../../../lib/clients/whatsapp";
import { leadGreeting, type LeadGreetingContext } from "../../../lib/clients/lead-greeting";
import InitialWhatsAppLink from "./InitialWhatsAppLink";

export default function AttendClientButton({ name, phone, contacted = false, greetingContext, leadId }: { name: string; phone: string; contacted?: boolean; greetingContext?: LeadGreetingContext; leadId?: number }) {
  const message = !contacted && greetingContext ? leadGreeting(name, greetingContext) : undefined;
  const href = clientWhatsAppUrl(name, phone, contacted, message);
  if (!href) return <p className="text-xs text-amber-300">Confira o telefone para iniciar o atendimento pelo WhatsApp.</p>;
  const className = "inline-flex min-h-11 shrink-0 items-center justify-center border border-emerald-500/40 bg-emerald-500/10 px-5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300 transition hover:bg-emerald-500 hover:text-black";
  if (message) return <InitialWhatsAppLink href={href} className={className} leadId={leadId} />;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      title={contacted ? "Retomar a conversa no WhatsApp" : "Abrir WhatsApp com a mensagem inicial preenchida"}
      className={className}>
      {contacted ? "Falar no WhatsApp" : "Atender cliente"}
    </a>
  );
}
