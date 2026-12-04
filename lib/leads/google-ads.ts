import { createHash, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "../../generated/prisma/client";

export const GOOGLE_ADS_SOURCE_PREFIX = "/google-ads/formularios/";
export const GOOGLE_ADS_CONSENT_VERSION = "google-ads-lead-form-2026-12-v1";

export function validGoogleAdsKey(received: unknown, expected: string): boolean {
  if (typeof received !== "string" || !received || !expected) return false;
  return timingSafeEqual(createHash("sha256").update(received).digest(),
    createHash("sha256").update(expected).digest());
}

function text(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

const questionLabels: Record<string, string> = {
  PROPERTY_TYPE: "Tipo de imóvel", PRICE_RANGE: "Faixa de valor",
  PREFERRED_LOCATION: "Localização desejada", CITY: "Cidade",
  REALTOR_HELP_GOAL: "Objetivo", PURCHASE_TIMELINE: "Prazo de compra",
  EMAIL: "E-mail", WORK_EMAIL: "E-mail profissional", COMPANY_NAME: "Empresa",
  POSTAL_CODE: "CEP", REGION: "Estado", COUNTRY: "País", STREET_ADDRESS: "Endereço",
};

export function parseGoogleAdsLead(body: Record<string, unknown>) {
  const leadId = text(body.lead_id, 512);
  if (!leadId || (typeof body.lead_id === "string" && body.lead_id.length > 512) ||
      !Array.isArray(body.user_column_data) || body.user_column_data.length > 50 ||
      (body.is_test !== undefined && typeof body.is_test !== "boolean")) {
    throw new Error("Invalid lead payload");
  }
  const fields = new Map<string, { value: string; label: string }>();
  for (const column of body.user_column_data) {
    if (!column || typeof column !== "object") continue;
    const id = text(column.column_id, 100);
    const value = text(column.string_value, 1000);
    if (id && value) fields.set(id, { value, label: text(column.column_name, 160) });
  }
  const name = (fields.get("FULL_NAME")?.value ||
    [fields.get("FIRST_NAME")?.value, fields.get("LAST_NAME")?.value].filter(Boolean).join(" ")).slice(0, 120);
  const rawPhone = fields.get("PHONE_NUMBER")?.value ?? "";
  const phone = rawPhone.replace(/[\s()+.-]/g, "");
  if (!name || !/^\d{8,15}$/.test(phone)) throw new Error("Name and phone are required");
  const test = body.is_test === true;
  const notes = [test ? "TESTE GOOGLE ADS — NÃO É CLIENTE. Entrega técnica do formulário ao CRM." : "Contato recebido pelo formulário do Google Ads."];
  for (const column of ["form_id", "campaign_id", "adgroup_id", "creative_id"] as const) {
    const id = body[column];
    if (typeof id === "string" && /^\d{1,22}$/.test(id)) notes.push(`${column}: ${id}`);
    else if (typeof id === "number" && Number.isSafeInteger(id) && id >= 0) notes.push(`${column}: ${id}`);
  }
  for (const [id, field] of fields) {
    if (!["FULL_NAME", "FIRST_NAME", "LAST_NAME", "PHONE_NUMBER"].includes(id) &&
        !/^(?:GCLID|GCL_ID|GOOGLE_KEY|UTM_)/i.test(id)) {
      const label = (questionLabels[id] ?? (field.label || id.replaceAll("_", " "))).replace(/[\r\n]+/g, " ");
      notes.push(`${label}: ${field.value.replace(/[\r\n]+/g, " ")}`);
    }
  }
  const submittedAt = typeof body.lead_submit_time === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(body.lead_submit_time) ? new Date(body.lead_submit_time) : null;
  return {
    // A stable, non-personal marker supports retries without a schema migration.
    sourcePage: GOOGLE_ADS_SOURCE_PREFIX + createHash("sha256").update(leadId).digest("hex"),
    name: test ? "TESTE GOOGLE ADS - NÃO É CLIENTE" : name,
    phone, notes: notes.join("\n"), test,
    submittedAt: submittedAt && Number.isFinite(submittedAt.getTime()) ? submittedAt : null,
  };
}

export async function saveGoogleAdsLead(prisma: PrismaClient, lead: ReturnType<typeof parseGoogleAdsLead>, interestTitle?: string, propertyCode = "GERAL") {
  // Google reuses its dummy lead ID across forms; scope property tests without changing real lead deduplication.
  const sourcePage = lead.test && propertyCode !== "GERAL" ? `${lead.sourcePage}/test/${propertyCode}` : lead.sourcePage;
  return prisma.$transaction(async tx => {
    // Same allocation lock as website leads; retries never create another contact.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2026093001)`;
    const existing = await tx.portalLead.findFirst({ where: { sourcePage }, select: { id: true } });
    if (existing) return { id: existing.id, created: false };
    const property = propertyCode === "GERAL" ? null : await tx.property.findUnique({ where: { code: propertyCode }, select: { id: true, title: true } });
    if (propertyCode !== "GERAL" && !property) throw new Error("Mapped property unavailable");
    const agents = lead.test ? [] : await tx.agent.findMany({
      where: { role: "CAPTADOR", active: true },
      select: { id: true, portalLeads: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
    });
    agents.sort((a, b) => (a.portalLeads[0]?.createdAt.getTime() ?? 0) -
      (b.portalLeads[0]?.createdAt.getTime() ?? 0) || a.id - b.id);
    const saved = await tx.portalLead.create({ data: {
      propertyId: property?.id, propertyCode, propertyTitle: property?.title || interestTitle || "Interesse em imóveis — formulário Google Ads",
      name: lead.name, phone: lead.phone, notes: lead.notes, sourcePage,
      agentId: agents[0]?.id ?? null, status: lead.test ? "ENCERRADO" : "NOVO",
      consentVersion: GOOGLE_ADS_CONSENT_VERSION,
      consentText: "Contato recebido por envio do formulário hospedado no Google Ads, com a Política de Privacidade da B&B apresentada no formulário. Origem da solicitação de atendimento; não representa consentimento de publicidade no portal.",
      ...(lead.submittedAt ? { consentedAt: lead.submittedAt } : {}),
      // Google-hosted contact delivery does not establish portal advertising consent.
      // Do not persist the click ID or fabricate consent/UTM evidence.
    }, select: { id: true } });
    return { id: saved.id, created: true };
  });
}

export async function handleGoogleAdsLead(request: Request, dependencies: {
  key: string | undefined;
  save: (lead: ReturnType<typeof parseGoogleAdsLead>) => Promise<unknown>;
}): Promise<Response> {
  const response = (status: number, message?: string) => Response.json(message ? { message } : {}, { status });
  if (!dependencies.key) return response(503, "Integration unavailable");
  if (!request.body) return response(400, "Invalid JSON");
  const reader = request.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  let body: Record<string, unknown>;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) { await reader.cancel(); return response(413, "Payload too large"); }
      chunks.push(value);
    }
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return response(400, "Invalid JSON");
    body = parsed as Record<string, unknown>;
  } catch { return response(400, "Invalid JSON"); }
  if (!validGoogleAdsKey(body.google_key, dependencies.key)) return response(401, "Invalid key");
  let lead: ReturnType<typeof parseGoogleAdsLead>;
  try { lead = parseGoogleAdsLead(body); } catch { return response(400, "Name, phone and lead ID are required"); }
  try {
    await dependencies.save(lead);
    return response(200);
  } catch {
    // A non-success response makes Google retry; never acknowledge an unsaved lead.
    console.error("Google Ads lead delivery failed");
    return response(503, "Temporary storage failure");
  }
}
