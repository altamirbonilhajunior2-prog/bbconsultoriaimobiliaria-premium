import { prisma } from "../../../../lib/prisma";
import { getAccessContext } from "../../../../lib/admin/access";
import { assumeIrisLead } from "./iris-actions";

const stateLabels: Record<string, string> = { WAITING: "Aguardando resposta do cliente", ACTIVE: "Íris atendendo",
  HANDOFF: "Aguardando corretor", HUMAN: "Corretor assumiu", OPTED_OUT: "Cliente pediu para não receber mensagens" };
const messageLabels: Record<string, string> = { PENDING: "Aguardando envio", SENDING: "Envio em processamento", SENT: "Enviada",
  DELIVERED: "Entregue", READ: "Lida", FAILED: "Falha de entrega", UNKNOWN: "Envio sem confirmação — conferir no WhatsApp", CANCELLED: "Envio cancelado", RECEIVED: "Recebida" };

export default async function IrisLeadPanel({ clientId }: { clientId: number }) {
  if (process.env.IRIS_LEADS_INSTALLED !== "true") return null;
  const access = await getAccessContext();
  const sessions = await prisma.irisLeadSession.findMany({ where: { lead: { clientId, ...(access.isAdmin ? {} : { agentId: access.agentId ?? -1 }) } },
    include: { messages: { orderBy: { createdAt: "desc" }, take: 30 }, lead: { select: { propertyCode: true } } }, orderBy: { createdAt: "desc" }, take: 5 });
  if (!sessions.length) return null;
  return <article className="border border-white/10 bg-[#0a0a0a] p-6 lg:p-8">
    <h2 className="font-serif text-3xl">Atendimento pela Íris</h2>
    {sessions.map(session => <section key={session.id} className="mt-6 border-t border-white/10 pt-6">
      <p className="text-amber-400">{stateLabels[session.state] || "Conferir atendimento"} · {session.lead.propertyCode}</p>
      <p className="mt-2 text-sm text-zinc-400">A saudação automática mantém o contato como novo até o corretor assumir.</p>
      {["WAITING", "ACTIVE", "HANDOFF"].includes(session.state) && <form action={assumeIrisLead} className="mt-4">
        <input type="hidden" name="sessionId" value={session.id} />
        <button className="border border-amber-400 px-4 py-3 text-amber-400" type="submit">Assumir atendimento e pausar Íris</button>
      </form>}
      <details className="mt-4"><summary className="cursor-pointer">Ver mensagens e situação dos envios</summary>
        <ol className="mt-4 space-y-4">{session.messages.map(message => <li key={message.id} className="border-l border-white/20 pl-4">
          <p className="text-xs text-zinc-400">{message.kind === "INBOUND" ? "Cliente" : message.kind === "HUMAN" ? "Corretor" : "Íris"} · {messageLabels[message.state] || message.state} · {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(message.createdAt)}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{message.text}</p>
        </li>)}</ol>
      </details>
    </section>)}
  </article>;
}
