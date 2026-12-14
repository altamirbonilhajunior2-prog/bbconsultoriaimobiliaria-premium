"use client";

import { greetingForTime } from "../../../lib/clients/lead-greeting";

export default function InitialWhatsAppLink({ href, className }: { href: string; className: string }) {
  function refreshGreeting(link: HTMLAnchorElement) {
    const url = new URL(link.href);
    const message = url.searchParams.get("text");
    if (!message) return;
    // Refresh only the greeting, even if this CRM tab has been open for hours.
    url.searchParams.set("text", message.replace(/^(Olá[^\n]*?! )(?:Bom dia|Boa tarde|Boa noite)(, tudo bem\?)/, `$1${greetingForTime()}$2`));
    link.href = url.toString();
  }
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className}
    title="Abrir WhatsApp com a mensagem personalizada para revisar e enviar"
    onClick={event => refreshGreeting(event.currentTarget)}
    onAuxClick={event => refreshGreeting(event.currentTarget)}
    onContextMenu={event => refreshGreeting(event.currentTarget)}>Atender cliente</a>;
}
