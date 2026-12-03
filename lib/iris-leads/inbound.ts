import type { Prisma, PrismaClient } from "../../generated/prisma/client";
import { decideNextIrisQuestion, mergeIrisProfile } from "../iris/conversation";
import { interpretLeadMessage } from "./interpret";
import { normalizePhone, phoneHash, wantsHuman, wantsStop, type WelcomeConfig } from "./policy";
import { recordEvent } from "./store";

type Message = { id?: string; from?: string; to?: string; timestamp?: string; type?: string;
  text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } };
type Status = { id?: string; status?: string; biz_opaque_callback_data?: string };
type Value = { metadata?: { phone_number_id?: string }; messages?: Message[]; message_echoes?: Message[]; statuses?: Status[] };
export type LeadWebhook = { entry?: { changes?: { field?: string; value?: Value }[] }[] };

export function inboundText(message: Message) {
  return (message.text?.body || message.button?.text || message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || "").trim().slice(0, 4000);
}

async function receive(db: PrismaClient, sessionId: string, message: Message, echo: boolean, config: WelcomeConfig | null,
  interpreter = interpretLeadMessage, now = new Date()) {
  if (!message.id || message.id.length > 255) throw new Error("INVALID_MESSAGE_ID");
  const text = inboundText(message);
  const timestamp = Number(message.timestamp);
  const receivedAt = Number.isFinite(timestamp) && timestamp > 0 ? new Date(timestamp * 1000) : null;
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "IrisLeadSession" WHERE id = ${sessionId}::uuid FOR UPDATE`;
    if (await tx.irisLeadMessage.findUnique({ where: { externalId: message.id } })) return;
    const session = await tx.irisLeadSession.findUniqueOrThrow({ where: { id: sessionId }, include: { lead: true } });
    await tx.irisLeadMessage.create({ data: { sessionId, kind: echo ? "HUMAN" : "INBOUND", state: "RECEIVED", externalId: message.id,
      text: text || `[Mensagem ${message.type || "não textual"}; consultar no WhatsApp]` } });
    if (echo) {
      if (session.state !== "OPTED_OUT") await tx.irisLeadSession.update({ where: { id: sessionId }, data: { state: "HUMAN", reason: "Corretor assumiu pelo WhatsApp" } });
      await tx.irisLeadMessage.updateMany({ where: { sessionId, state: "PENDING" }, data: { state: "CANCELLED" } });
      await recordEvent(tx, sessionId, "Corretor assumiu pelo WhatsApp. Respostas automáticas interrompidas.");
      return;
    }
    await recordEvent(tx, sessionId, `Mensagem recebida: ${text || "conteúdo não textual; consultar no WhatsApp"}`);
    if (wantsStop(text)) {
      await tx.irisLeadSuppression.upsert({ where: { phoneHash: phoneHash(session.phone) }, create: { phoneHash: phoneHash(session.phone) }, update: {} });
      await tx.irisLeadSession.update({ where: { id: sessionId }, data: { state: "OPTED_OUT", reason: "Cliente solicitou interrupção" } });
      await tx.irisLeadMessage.updateMany({ where: { sessionId, state: "PENDING" }, data: { state: "CANCELLED" } });
      await recordEvent(tx, sessionId, "Cliente pediu para interromper as mensagens. Envios bloqueados.");
      return;
    }
    if (!config || !["WAITING", "ACTIVE"].includes(session.state) || session.lead.status !== "NOVO") return;
    if (!receivedAt || receivedAt > now || now.getTime() - receivedAt.getTime() > 23 * 3600_000) return;
    // Human CRM attendance must win even if the lead stage has not yet been updated.
    if (session.lead.clientId && await tx.commercialEvent.findFirst({ where: { clientId: session.lead.clientId,
      createdAt: { gte: session.createdAt }, type: { not: "NOVO_CONTATO" }, NOT: { description: { startsWith: "Íris — atendimento automático" } } }, select: { id: true } })) {
      await tx.irisLeadSession.update({ where: { id: sessionId }, data: { state: "HUMAN", reason: "Atendimento humano no CRM" } });
      return;
    }
    const replies = await tx.irisLeadMessage.count({ where: { sessionId, kind: "REPLY" } });
    let handoff = wantsHuman(text) || !text || replies >= 12;
    let profile = session.profile;
    let response = "Vou encaminhar seu atendimento a um consultor da B&B, que dará continuidade com você.";
    if (!handoff) {
      try {
        // Context is restricted to the prospect's submitted preferences and prior structured profile.
        // No private conversations from other flows or financial/identity records are sent to the model.
        const interpreted = await interpreter(`Preferências já informadas: ${JSON.stringify(session.profile || {})}\nDados do formulário: ${(session.lead.notes || "").slice(0, 3000)}\nNova mensagem: ${text}`);
        const decision = decideNextIrisQuestion(mergeIrisProfile(session.profile, interpreted));
        profile = decision.profile as unknown as Prisma.JsonObject;
        handoff = decision.readyForHandoff;
        if (!handoff && decision.nextQuestion) response = decision.nextQuestion;
      } catch { handoff = true; }
    }
    await tx.irisLeadSession.update({ where: { id: sessionId }, data: { state: handoff ? "HANDOFF" : "ACTIVE",
      profile: profile as Prisma.InputJsonValue | undefined, lastInboundAt: receivedAt,
      reason: handoff ? "Aguardando continuidade pelo corretor" : null } });
    // A response supersedes an unsent greeting, without another unsolicited follow-up.
    await tx.irisLeadMessage.updateMany({ where: { sessionId, kind: "WELCOME", state: "PENDING" }, data: { state: "CANCELLED" } });
    await tx.irisLeadMessage.create({ data: { sessionId, kind: "REPLY", text: response } });
    if (handoff) await recordEvent(tx, sessionId, `Encaminhado ao corretor. Preferências: ${JSON.stringify(profile || {})}`);
  }, { timeout: 25000 });
}

// Remove ONLY messages owned by this new flow. All Jaguary events reach the existing handler unchanged.
// Ownership persists when disabled so a paused session cannot fall through into the legacy IA.
export async function routeLeadWebhook<T extends LeadWebhook>(db: PrismaClient, payload: T, config: WelcomeConfig | null,
  interpreter = interpretLeadMessage): Promise<T> {
  const output = structuredClone(payload);
  for (const entry of output.entry || []) for (const change of entry.changes || []) {
    const value = change.value, phoneNumberId = value?.metadata?.phone_number_id;
    if (!value || !phoneNumberId) continue;
    if (change.field === "messages") for (const status of value.statuses || []) {
      if (!status.id || !["sent", "delivered", "read", "failed"].includes(status.status || "")) continue;
      const id = status.biz_opaque_callback_data;
      const where = { session: { phoneNumberId }, OR: [{ externalId: status.id }, ...(/^[0-9a-f-]{36}$/i.test(id || "") ? [{ id }] : [])] };
      const owned = await db.irisLeadMessage.findFirst({ where });
      if (!owned) continue;
      const ranks: Record<string, number> = { SENDING: 0, UNKNOWN: 0, SENT: 1, FAILED: 2, DELIVERED: 3, READ: 4 };
      const next = status.status!.toUpperCase();
      if ((ranks[next] ?? 0) > (ranks[owned.state] ?? 0)) await db.$transaction(async tx => {
        const updated = await tx.irisLeadMessage.updateMany({ where: { id: owned.id, state: owned.state }, data: { state: next, externalId: status.id } });
        if (updated.count && ["DELIVERED", "FAILED"].includes(next)) await recordEvent(tx, owned.sessionId,
          next === "DELIVERED" ? "WhatsApp confirmou a entrega da mensagem." : "WhatsApp informou falha na entrega. Conferir o atendimento.");
      });
    }
    const echo = change.field === "smb_message_echoes";
    if (change.field !== "messages" && !echo) continue;
    const key = echo ? "message_echoes" : "messages";
    const unowned: Message[] = [];
    for (const message of value[key] || []) {
      const phone = normalizePhone((echo ? message.to : message.from) || "");
      const session = phone ? await db.irisLeadSession.findUnique({ where: { phone }, select: { id: true, phoneNumberId: true } }) : null;
      if (!session || session.phoneNumberId !== phoneNumberId) { unowned.push(message); continue; }
      await receive(db, session.id, message, echo, config, interpreter);
    }
    value[key] = unowned;
  }
  return output;
}
