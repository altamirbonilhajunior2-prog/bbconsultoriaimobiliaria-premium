import { createHash, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client";
import { OLX_LEADS_SOURCE_PREFIX } from "./olx-source";

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function field(value: unknown, max: number): string {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > max || value.includes("\0")) throw new Error("Invalid field");
  return value.trim();
}
const line = (value: string) => value.replace(/[\r\n]+/g, " ");

export function validOlxAuthorization(authorization: string | null, key: string): boolean {
  if (!key || !authorization || authorization.length > 4096) return false;
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(authorization);
  if (!match) return false;
  const received = Buffer.from(match[1], "base64");
  return timingSafeEqual(createHash("sha256").update(received).digest(),
    createHash("sha256").update(`vivareal:${key}`).digest());
}

const channels: Record<string, string> = {
  CONTACT_CHAT: "Conversa no portal", CONTACT_FORM: "Formulário de contato",
  CLICK_WHATSAPP: "Clique no WhatsApp — não confirma mensagem enviada",
  PHONE_VIEW: "Visualização do telefone — não confirma ligação",
  CLICK_SCHEDULE: "Clique para agendar — não confirma agendamento",
  VISIT_REQUEST: "Solicitação de visita — aguarda confirmação da equipe",
  LEAD_FINANCING: "Interesse em financiamento",
};

export function parseOlxLead(body: Record<string, unknown>) {
  const id = field(body.originLeadId, 256);
  const name = field(body.name, 120);
  const email = field(body.email, 254);
  const origin = field(body.leadOrigin, 100) || "Grupo OLX";
  const extra = isRecord(body.extraData) ? body.extraData : {};
  const leadType = field(extra.leadType, 100);
  const propertyCode = field(body.clientListingId, 30).toUpperCase();
  const withoutListing = origin === "MCMV_OLX" || leadType === "LEAD_FINANCING";
  if (!id || !name || /[\r\n]/.test(id + name) ||
      (propertyCode ? !/^[A-Z0-9_-]{1,30}$/.test(propertyCode) : !withoutListing)) throw new Error("Invalid lead");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email");
  const ddd = field(body.ddd, 8).replace(/[\s()+.-]/g, "");
  const number = field(body.phone, 32).replace(/[\s()+.-]/g, "");
  const legacy = field(body.phoneNumber, 32).replace(/[\s()+.-]/g, "");
  let phone = number ? (/^\d{8,9}$/.test(number) && /^\d{2}$/.test(ddd) ? ddd + number : number) : legacy;
  if (/^\d{10,11}$/.test(phone)) phone = `55${phone}`;
  if ((phone && !/^[1-9]\d{9,14}$/.test(phone)) || (!phone && !email)) throw new Error("Invalid contact");
  const timestamp = field(body.timestamp, 50);
  const submittedAt = timestamp ? new Date(timestamp) : null;
  if (timestamp && (!/^\d{4}-\d{2}-\d{2}T/.test(timestamp) || !Number.isFinite(submittedAt!.getTime()))) throw new Error("Invalid timestamp");
  const message = field(body.message, 16000);
  const notes = ["Contato recebido pela integração do Grupo OLX. Nenhuma mensagem automática enviada.",
    `originLeadId: ${id}`, `Origem informada: ${line(origin)}`];
  const listingId = field(body.originListingId, 256);
  if (listingId) notes.push(`originListingId: ${line(listingId)}`);
  if (propertyCode) notes.push(`Referência do imóvel: ${propertyCode}`);
  if (email) notes.push(`E-mail: ${email}`);
  if (submittedAt) notes.push(`Solicitação original: ${submittedAt.toISOString()}`);
  if (leadType) notes.push(`Canal: ${channels[leadType] || line(leadType)}`);
  if (extra.leadCerto === true) notes.push("Interesse: Imóvel semelhante (LeadCerto); confirmar a preferência com o contato.");
  const transaction = field(body.transactionType, 30);
  if (transaction) notes.push(`Finalidade do anúncio: ${transaction === "SELL" ? "Compra" : transaction === "RENT" ? "Locação" : line(transaction)}`);
  if (message) notes.push(`Mensagem: ${message.replace(/\r\n?/g, "\n").replace(/\n/g, "\n  ")}`);
  return {
    sourcePage: OLX_LEADS_SOURCE_PREFIX + createHash("sha256").update(id).digest("hex"),
    name, phone, propertyCode: propertyCode || "GERAL", notes: notes.join("\n"), submittedAt,
  };
}

export async function saveOlxLead(prisma: PrismaClient, lead: ReturnType<typeof parseOlxLead>) {
  return prisma.$transaction(async tx => {
    // Shared allocation lock also serializes concurrent retries before the lookup/create.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026093001)`;
    const existing = await tx.portalLead.findFirst({ where: { sourcePage: lead.sourcePage }, select: { id: true } });
    if (existing) return { id: existing.id, created: false };
    const property = lead.propertyCode === "GERAL" ? null : await tx.property.findUnique({
      where: { code: lead.propertyCode }, select: { id: true, title: true },
    });
    // Preserve delayed inquiries even if an advertisement/property was removed.
    const missingProperty = lead.propertyCode !== "GERAL" && !property;
    const agents = await tx.agent.findMany({
      where: { role: "CAPTADOR", active: true },
      select: { id: true, portalLeads: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
    });
    agents.sort((a, b) => (a.portalLeads[0]?.createdAt.getTime() ?? 0) -
      (b.portalLeads[0]?.createdAt.getTime() ?? 0) || a.id - b.id);
    const saved = await tx.portalLead.create({ data: {
      name: lead.name, phone: lead.phone, propertyCode: lead.propertyCode,
      propertyId: property?.id ?? null,
      propertyTitle: property?.title || (missingProperty ? "Referência recebida — conferir imóvel no CRM" : "Atendimento geral — Grupo OLX"),
      notes: lead.notes + (missingProperty ? "\nVínculo do imóvel: Referência não localizada no CRM; preservada para conferência." : ""),
      sourcePage: lead.sourcePage, utmSource: "Grupo OLX",
      agentId: agents[0]?.id ?? null, status: "NOVO",
      consentVersion: "grupo-olx-delivery-2026-12-v1",
      consentText: "Dados recebidos do Grupo OLX para atendimento do contato. O recebimento não comprova consentimento para publicidade, mensagem enviada ou atendimento realizado.",
      ...(lead.submittedAt ? { consentedAt: lead.submittedAt } : {}),
      // Never update clients, their stages/history, or trigger any outbound messaging.
    }, select: { id: true } });
    return { id: saved.id, created: true };
  });
}

export async function handleOlxLead(request: Request, dependencies: {
  key: string | undefined;
  save: (lead: ReturnType<typeof parseOlxLead>) => Promise<unknown>;
}): Promise<Response> {
  const respond = (status: number, message?: string) => Response.json(message ? { message } : {}, {
    status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
  if (!dependencies.key) return respond(503, "Integration unavailable");
  if (!validOlxAuthorization(request.headers.get("authorization"), dependencies.key)) return respond(401, "Unauthorized");
  if (!request.body) return respond(400, "Invalid JSON");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let lead: ReturnType<typeof parseOlxLead>;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) { await reader.cancel(); return respond(413, "Payload too large"); }
      chunks.push(value);
    }
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!isRecord(body)) return respond(400, "Invalid JSON");
    lead = parseOlxLead(body);
  } catch { return respond(400, "Invalid lead payload"); }
  try {
    await dependencies.save(lead);
    return respond(200);
  } catch {
    console.error("Grupo OLX lead delivery failed");
    return respond(503, "Temporary storage failure");
  }
}
