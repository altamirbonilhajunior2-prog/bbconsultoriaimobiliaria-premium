import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client";
import { BELLE_MONT_INTEREST, BELLE_MONT_PROPERTY_CODE } from "./belle-mont";

export const META_LEADS_SOURCE_PREFIX = "/meta-ads/formularios/";
export type MetaForm = { label: string; propertyCode: string; interestTitle?: string };
export type MetaConfig = { pageId: string; token: string; secret: string; verifyToken: string; forms: Record<string, MetaForm> };
type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
export function metaId(value: unknown): string {
  const id = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
  return typeof id === "string" && /^\d{1,30}$/.test(id) ? id : "";
}
export function metaConfig(env: Record<string, string | undefined>): MetaConfig | null {
  try {
    const pageId = metaId(env.META_LEADS_PAGE_ID);
    const token = env.META_LEADS_PAGE_TOKEN?.trim();
    const secret = env.META_LEADS_APP_SECRET?.trim();
    const verifyToken = env.META_LEADS_VERIFY_TOKEN?.trim();
    const raw: unknown = JSON.parse(env.META_LEADS_FORMS || "{}");
    if (!pageId || !token || !secret || !verifyToken || !record(raw) || !Object.keys(raw).length || Object.keys(raw).length > 10) return null;
    const forms: Record<string, MetaForm> = {};
    for (const [id, form] of Object.entries(raw)) {
      if (!metaId(id) || !record(form) || !text(form.label, 120) || typeof form.propertyCode !== "string" || !/^[A-Z0-9]{1,30}$/.test(form.propertyCode)) return null;
      forms[id] = { label: text(form.label, 120), propertyCode: form.propertyCode };
    }
    // Separate opt-in setting: never replace the existing forms or their routing.
    // Keep the original form enabled for in-flight leads when replacing an ad's form.
    for (const key of ["META_BELLE_MONT_FORM_ID", "META_BELLE_MONT_QUALIFIED_FORM_ID", "META_BELLE_MONT_DUPLEX_FORM_ID", "META_BELLE_MONT_INFORMATION_FORM_ID"]) {
      const belleMontId = metaId(env[key]?.trim());
      if (belleMontId && !forms[belleMontId]) {
        forms[belleMontId] = { label: BELLE_MONT_INTEREST, propertyCode: BELLE_MONT_PROPERTY_CODE, interestTitle: BELLE_MONT_INTEREST };
      }
    }
    for (const key of ["META_ALTA_VISTA_FORM_ID", "META_ALTA_VISTA_UPDATED_FORM_ID"]) {
      const altaVistaId = metaId(env[key]?.trim());
      if (altaVistaId && !forms[altaVistaId]) {
        forms[altaVistaId] = { label: "Alta Vista — Urbanova — BBA109", propertyCode: "BBA109" };
      }
    }
    // New qualification forms coexist with the originals for in-flight leads.
    const qualifiedForms: [string, MetaForm][] = [
      ["META_PORTAL_QUALIFIED_FORM_ID", { label: "Portal — perfil, finalidade e prazo", propertyCode: "GERAL" }],
      ["META_PATIO_QUALIFIED_FORM_ID", { label: "Pátio São José — BBA002", propertyCode: "BBA002" }],
      ["META_ALTA_VISTA_QUALIFIED_FORM_ID", { label: "Alta Vista — Urbanova — BBA109", propertyCode: "BBA109" }],
    ];
    for (const [key, form] of qualifiedForms) {
      const id = metaId(env[key]?.trim());
      if (id && !forms[id]) forms[id] = form;
    }
    return { pageId, token, secret, verifyToken, forms };
  } catch { return null; }
}
const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const response = (status: number, message: string) => Response.json({ message }, { status, headers });
export function verifyMetaWebhook(request: Request, expected: string | undefined) {
  const params = new URL(request.url).searchParams;
  const supplied = params.get("hub.verify_token") || "";
  const challenge = params.get("hub.challenge") || "";
  if (!expected) return response(503, "Integration unavailable");
  if (params.get("hub.mode") !== "subscribe" || !/^\d{1,100}$/.test(challenge) ||
      !timingSafeEqual(createHash("sha256").update(supplied).digest(), createHash("sha256").update(expected).digest())) return response(403, "Verification refused");
  return new Response(challenge, { headers: { ...headers, "Content-Type": "text/plain" } });
}
export function validMetaSignature(body: Uint8Array, signature: string | null, secret: string) {
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature.slice(7), "hex"), createHmac("sha256", secret).update(body).digest());
}
export type MetaEvent = { id: string; formId: string; pageId: string };
export function metaEvents(body: unknown, config: MetaConfig): MetaEvent[] {
  if (!record(body) || body.object !== "page" || !Array.isArray(body.entry) || body.entry.length > 100) throw new Error("Invalid event");
  const events = new Map<string, MetaEvent>();
  for (const entry of body.entry) {
    if (!record(entry) || metaId(entry.id) !== config.pageId) continue;
    if (!Array.isArray(entry.changes) || entry.changes.length > 100) throw new Error("Invalid changes");
    for (const change of entry.changes) {
      if (!record(change) || change.field !== "leadgen") continue;
      if (!record(change.value)) throw new Error("Invalid lead event");
      const value = change.value;
      const formId = metaId(value.form_id);
      if (!config.forms[formId]) continue;
      const id = metaId(value.leadgen_id), pageId = metaId(value.page_id);
      if (!id || pageId !== config.pageId) throw new Error("Invalid lead event");
      events.set(id, { id, formId, pageId });
      if (events.size > 100) throw new Error("Too many leads");
    }
  }
  return [...events.values()];
}
export function metaSource(event: MetaEvent) { return META_LEADS_SOURCE_PREFIX + createHash("sha256").update(`${event.pageId}:${event.id}`).digest("hex"); }
export function parseMetaLead(raw: unknown, event: MetaEvent, form: MetaForm) {
  if (!record(raw) || metaId(raw.id) !== event.id || metaId(raw.form_id) !== event.formId || !Array.isArray(raw.field_data) || raw.field_data.length > 50) throw new Error("Invalid retrieved lead");
  const fields = new Map<string, string>();
  for (const field of raw.field_data) {
    if (!record(field) || !Array.isArray(field.values) || field.values.length > 20) throw new Error("Invalid field");
    const key = text(field.name, 180);
    if (key) fields.set(key, field.values.map(v => text(v, 1000)).filter(Boolean).join("; ").slice(0, 2000));
  }
  // Meta can export the form's contact fields with localized Portuguese keys.
  const name = (fields.get("full_name") || fields.get("nome_completo") || [fields.get("first_name"), fields.get("last_name")].filter(Boolean).join(" ")).slice(0, 120);
  const rawPhone = fields.get("phone_number") || fields.get("telefone") || "";
  // Meta's official testing tool uses these literal dummy fields. Never assign
  // or contact them as real customers, and never infer test status from no ad ID.
  const test = /^<*test lead: dummy data for (?:full_name|nome_completo)>*$/i.test(name) && /^<*test lead: dummy data for (?:phone_number|telefone)>*$/i.test(rawPhone);
  const phone = test ? "00000000" : rawPhone.replace(/[\s()+.-]/g, "");
  if (!name || !/^\d{8,15}$/.test(phone)) throw new Error("Name and phone required");
  const notes = [test ? "TESTE META ADS — NÃO É CLIENTE. Teste oficial de entrega ao CRM." : "Contato recebido pelo formulário do Meta Ads.", `Campanha/formulário: ${form.label}`, `form_id: ${event.formId}`];
  for (const key of ["ad_id", "campaign_id", "adset_id"]) if (metaId(raw[key])) notes.push(`${key}: ${metaId(raw[key])}`);
  for (const [key, value] of fields) if (!["full_name", "nome_completo", "first_name", "last_name", "phone_number", "telefone"].includes(key)) notes.push(`${key === "email" ? "E-mail" : key.replaceAll("_", " ")}: ${value}`);
  const submittedAt = new Date(text(raw.created_time, 80));
  if (!Number.isFinite(submittedAt.getTime())) throw new Error("Submission date required");
  return { sourcePage: metaSource(event), name: test ? "TESTE META ADS - NÃO É CLIENTE" : name, phone, notes: notes.join("\n"), submittedAt, test, ...form };
}
export async function retrieveMetaLead(event: MetaEvent, config: MetaConfig, fetcher: typeof fetch = fetch) {
  const url = new URL(`https://graph.facebook.com/v27.0/${event.id}`);
  url.searchParams.set("fields", "id,created_time,form_id,ad_id,campaign_id,adset_id,field_data");
  url.searchParams.set("appsecret_proof", createHmac("sha256", config.secret).update(config.token).digest("hex"));
  const result = await fetcher(url, { headers: { Authorization: `Bearer ${config.token}` }, signal: AbortSignal.timeout(8000), cache: "no-store", redirect: "error" });
  if (!result.ok) throw new Error("Meta retrieval unavailable");
  return parseMetaLead(await result.json(), event, config.forms[event.formId]);
}
export async function saveMetaLead(prisma: PrismaClient, lead: ReturnType<typeof parseMetaLead>) {
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026093001)`;
    const existing = await tx.portalLead.findFirst({ where: { sourcePage: lead.sourcePage }, select: { id: true } });
    if (existing) return { id: existing.id, created: false };
    const property = lead.propertyCode === "GERAL" ? null : await tx.property.findUnique({ where: { code: lead.propertyCode }, select: { id: true, title: true } });
    if (lead.propertyCode !== "GERAL" && !property) throw new Error("Mapped property unavailable");
    const agents = lead.test ? [] : await tx.agent.findMany({ where: { role: "CAPTADOR", active: true }, select: { id: true, portalLeads: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } } });
    agents.sort((a,b) => (a.portalLeads[0]?.createdAt.getTime() ?? 0) - (b.portalLeads[0]?.createdAt.getTime() ?? 0) || a.id - b.id);
    const saved = await tx.portalLead.create({ data: {
      propertyId: property?.id, propertyCode: lead.propertyCode,
      propertyTitle: property?.title || lead.interestTitle || "Interesse em imóveis — formulário Meta Ads",
      name: lead.name, phone: lead.phone, notes: lead.notes, sourcePage: lead.sourcePage,
      agentId: agents[0]?.id ?? null, status: lead.test ? "ENCERRADO" : "NOVO",
      consentVersion: "meta-lead-form-2026-12-v1", consentedAt: lead.submittedAt,
      consentText: "Solicitação de atendimento enviada pelo formulário da B&B hospedado na Meta. A entrega não representa consentimento de publicidade no portal.",
    }, select: { id: true } });
    return { id: saved.id, created: true };
  });
}
export async function handleMetaLead(request: Request, dependencies: {
  config: MetaConfig | null; enabled: boolean; testOnly?: boolean;
  exists: (source: string) => Promise<boolean>;
  retrieve: (event: MetaEvent, config: MetaConfig) => Promise<ReturnType<typeof parseMetaLead>>;
  save: (lead: ReturnType<typeof parseMetaLead>) => Promise<unknown>;
}) {
  const { config } = dependencies;
  if (!config || !dependencies.enabled) return response(503, "Integration unavailable");
  if (!request.body) return response(400, "Invalid body");
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 262144) { await reader.cancel(); return response(413, "Payload too large"); }
      chunks.push(value);
    }
  } catch { return response(400, "Invalid body"); }
  const bytes = Buffer.concat(chunks);
  if (!validMetaSignature(bytes, request.headers.get("x-hub-signature-256"), config.secret)) return response(401, "Invalid signature");
  let events: MetaEvent[];
  try { events = metaEvents(JSON.parse(bytes.toString("utf8")), config); } catch { return response(400, "Invalid event"); }
  const start = Date.now();
  try {
    for (const event of events) {
      // Retries skip completed deliveries, allowing a large batch to progress.
      if (Date.now() - start > 40000) return response(503, "Retry remaining deliveries");
      if (await dependencies.exists(metaSource(event))) continue;
      const lead = await dependencies.retrieve(event, config);
      // Allow official dummy leads to validate delivery before enabling real contacts.
      // Real contacts receive a retryable response and are never saved in test mode.
      if (dependencies.testOnly && !lead.test) return response(503, "Real lead delivery not enabled");
      await dependencies.save(lead);
    }
    return response(200, "EVENT_RECEIVED");
  } catch {
    console.error("Meta lead delivery failed; retry required");
    return response(503, "Temporary delivery failure");
  }
}
