import type { PrismaClient } from "../../generated/prisma/client";
import { monthStart, type WelcomeConfig } from "./policy";
import { protectedContact, recordEvent } from "./store";

export async function sendLeadMessage(config: WelcomeConfig, to: string, kind: string, text: string, id: string, fetcher: typeof fetch = fetch) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) throw new Error("WHATSAPP_NOT_CONFIGURED");
  const message = kind === "WELCOME" ? { type: "template", template: { name: config.template, language: { code: "pt_BR" },
    components: [{ type: "body", parameters: [{ type: "text", text: text.match(/^Olá, (.*?)!/)?.[1] || "olá" }] },
      ...["Comprar", "Alugar", "Falar com corretor"].map((payload, index) => ({ type: "button", sub_type: "quick_reply", index: String(index), parameters: [{ type: "payload", payload }] }))] } }
    : { type: "text", text: { body: text, preview_url: false } };
  const response = await fetcher(`https://graph.facebook.com/v26.0/${config.phoneNumberId}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...message, biz_opaque_callback_data: id }),
    signal: AbortSignal.timeout(8000), redirect: "error", cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || typeof data?.messages?.[0]?.id !== "string") throw new Error("WHATSAPP_SEND_UNCONFIRMED");
  return data.messages[0].id as string;
}

// Claim before sending. Never retry an ambiguous delivery: callbacks can reconcile it.
export async function drainWelcomeQueue(db: PrismaClient, config: WelcomeConfig, sender = sendLeadMessage, now = new Date()) {
  // A process may stop after claiming but before it records the API result.
  await db.irisLeadMessage.updateMany({ where: { state: "SENDING", attemptedAt: { lt: new Date(now.getTime() - 120000) } }, data: { state: "UNKNOWN" } });
  const availableKinds: string[] = [];
  for (const [kind, cap] of [["WELCOME", config.maxGreetings], ["REPLY", config.maxReplies]] as const) {
    if (await db.irisLeadMessage.count({ where: { kind, attemptedAt: { gte: monthStart(now) } } }) < cap) availableKinds.push(kind);
  }
  const pending = await db.irisLeadMessage.findMany({ where: { state: "PENDING", kind: { in: availableKinds } },
    orderBy: { createdAt: "asc" }, take: 5, select: { id: true } });
  for (const candidate of pending) {
    const claimed = await db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026120301)`;
      const message = await tx.irisLeadMessage.findUniqueOrThrow({ where: { id: candidate.id }, include: { session: { include: { lead: true } } } });
      if (message.state !== "PENDING") return null;
      const session = message.session;
      const humanEvent = session.lead.clientId ? await tx.commercialEvent.findFirst({ where: { clientId: session.lead.clientId,
        createdAt: { gte: session.createdAt }, type: { not: "NOVO_CONTATO" }, NOT: { description: { startsWith: "Íris — atendimento automático" } } }, select: { id: true } }) : null;
      const blocked = !["WAITING", "ACTIVE", "HANDOFF"].includes(session.state) || humanEvent || session.lead.status !== "NOVO" ||
        session.phoneNumberId !== config.phoneNumberId || await protectedContact(tx, session.phone);
      const expired = message.kind === "WELCOME" ? now.getTime() - session.lead.consentedAt.getTime() > 24 * 3600_000
        : !session.lastInboundAt || now.getTime() - session.lastInboundAt.getTime() >= 24 * 3600_000;
      if (blocked || expired) {
        await tx.irisLeadMessage.update({ where: { id: message.id }, data: { state: "CANCELLED" } });
        if (humanEvent || session.lead.status !== "NOVO") await tx.irisLeadSession.update({ where: { id: session.id }, data: { state: "HUMAN", reason: "Atendimento assumido no CRM" } });
        return null;
      }
      const spent = await tx.irisLeadMessage.count({ where: { kind: message.kind, attemptedAt: { gte: monthStart(now) } } });
      if (spent >= (message.kind === "WELCOME" ? config.maxGreetings : config.maxReplies)) return null;
      await tx.irisLeadMessage.update({ where: { id: message.id }, data: { state: "SENDING", attemptedAt: now } });
      return message;
    });
    if (!claimed) continue;
    try {
      await db.$transaction(async tx => {
        // Serialize the final send with opt-out and the CRM takeover action.
        await tx.$queryRaw`SELECT id FROM "IrisLeadSession" WHERE id = ${claimed.sessionId}::uuid FOR UPDATE`;
        const current = await tx.irisLeadSession.findUniqueOrThrow({ where: { id: claimed.sessionId }, include: { lead: true } });
        if (!["WAITING", "ACTIVE", "HANDOFF"].includes(current.state) || current.lead.status !== "NOVO") {
          await tx.irisLeadMessage.updateMany({ where: { id: claimed.id, state: "SENDING" }, data: { state: "CANCELLED" } });
          return;
        }
        const externalId = await sender(config, current.phone, claimed.kind, claimed.text, claimed.id);
        await tx.irisLeadMessage.updateMany({ where: { id: claimed.id, state: { in: ["SENDING", "UNKNOWN"] } }, data: { state: "SENT", externalId } });
        await recordEvent(tx, claimed.sessionId, claimed.kind === "WELCOME" ? "Saudação enviada ao WhatsApp; aguardando resposta." : `Resposta enviada: ${claimed.text}`);
      }, { timeout: 15000 });
    } catch {
      await db.$transaction(async tx => {
        await tx.irisLeadMessage.updateMany({ where: { id: claimed.id, state: "SENDING" }, data: { state: "UNKNOWN" } });
        await recordEvent(tx, claimed.sessionId, "Envio sem confirmação. Conferir antes de repetir; nenhum reenvio automático será feito.");
      });
    }
  }
}
