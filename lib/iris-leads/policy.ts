import { PORTAL_LEAD_CONSENT_TEXT, PORTAL_LEAD_CONSENT_VERSION } from "../leads/consent";
import { createHash } from "node:crypto";

export const phoneHash = (phone: string) => createHash("sha256").update(phone).digest("hex");

export const JAGUARY_FORM = "29510466135274525";
export const JAGUARY_PROPERTY = "BBC062";
export type WelcomeConfig = {
  enabled: boolean; startedAt: Date; phoneNumberId: string; template: string;
  // Each entry must name the reviewed form and its actual WhatsApp opt-in wording.
  forms: Record<string, string>; maxGreetings: number; maxReplies: number;
};
export function welcomeConfig(env: Record<string, string | undefined>): WelcomeConfig | null {
  if (env.IRIS_LEADS_ENABLED !== "true") return null;
  const startedAt = new Date(env.IRIS_LEADS_STARTED_AT || "");
  const phoneNumberId = env.IRIS_LEADS_PHONE_NUMBER_ID || "";
  const template = env.IRIS_LEADS_TEMPLATE || "";
  const maxGreetings = Number(env.IRIS_LEADS_MAX_GREETINGS || 100);
  const maxReplies = Number(env.IRIS_LEADS_MAX_REPLIES || 1000);
  if (!Number.isFinite(startedAt.getTime()) || !/^\d{5,40}$/.test(phoneNumberId) ||
      !/^[a-z0-9_]{1,100}$/.test(template) || !Number.isSafeInteger(maxGreetings) ||
      maxGreetings < 1 || maxGreetings > 100 || !Number.isSafeInteger(maxReplies) || maxReplies < 1 || maxReplies > 1000) return null;
  try {
    const forms: unknown = JSON.parse(env.IRIS_LEADS_APPROVED_FORMS || "{}");
    if (!forms || typeof forms !== "object" || Array.isArray(forms)) return null;
    for (const [key, evidence] of Object.entries(forms)) {
      if (!/^(meta|google):\d{1,30}$/.test(key) || key === `meta:${JAGUARY_FORM}` ||
          typeof evidence !== "string" || evidence.length < 20 || evidence.length > 2000 || !/whatsapp/i.test(evidence)) return null;
    }
    return { enabled: true, startedAt, phoneNumberId, template, forms: forms as Record<string, string>, maxGreetings, maxReplies };
  } catch { return null; }
}
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const phone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return /^55[1-9]\d{9,10}$/.test(phone) ? phone : null;
}
export type Candidate = { name: string; phone: string; notes: string | null; status: string; propertyCode: string;
  sourcePage: string; createdAt: Date; consentedAt: Date; consentVersion: string; consentText: string };
export function welcomeEligibility(lead: Candidate, config: WelcomeConfig, now = new Date()): string | null {
  if (lead.status !== "NOVO" || !normalizePhone(lead.phone) || /TESTE|TEST LEAD/i.test(lead.name) ||
      lead.propertyCode === JAGUARY_PROPERTY || (lead.notes || "").includes(JAGUARY_FORM) || /jaguary/i.test(lead.notes || "")) return null;
  // Never send to historical contacts or delayed/replayed form submissions.
  if (lead.createdAt < config.startedAt || lead.consentedAt < config.startedAt || lead.consentedAt > now ||
      now.getTime() - lead.consentedAt.getTime() > 24 * 3600_000) return null;
  if (lead.consentVersion === PORTAL_LEAD_CONSENT_VERSION && lead.consentText === PORTAL_LEAD_CONSENT_TEXT &&
      !lead.sourcePage.startsWith("/google-ads/") && !lead.sourcePage.startsWith("/meta-ads/")) return lead.consentText;
  const provider = lead.sourcePage.startsWith("/meta-ads/") ? "meta" : lead.sourcePage.startsWith("/google-ads/") ? "google" : null;
  // Google may omit its original submission time. Saving a lead is still allowed,
  // but a local creation timestamp must not authorize an unsolicited welcome.
  if (provider === "google" && lead.notes?.match(/^Envio original do formulário: (.+)$/m)?.[1] !== lead.consentedAt.toISOString()) return null;
  const form = lead.notes?.match(/^form_id: (\d+)$/m)?.[1];
  return provider && form ? config.forms[`${provider}:${form}`] || null : null;
}
const clean = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function wantsStop(text: string) {
  const s = clean(text);
  return /^(sair|parar|cancelar|stop|pare)[.!\s]*$/.test(s) || /nao (quero|desejo).*(mensage|contato)|nao me (mande|envie|chame)|remov[ae].*(numero|contato)|exclu[ai].*(numero|contato)/.test(s);
}
export function wantsHuman(text: string) { return /corretor|consultor|humano|pessoa|atendente|bonilha|bbc\s*062|jaguary/.test(clean(text)); }
export function welcomeText(name: string) {
  const first = name.trim().split(/\s+/)[0].slice(0, 60);
  return `Olá, ${first}! Sou a Íris, assistente virtual da B&B Consultoria Imobiliária. Recebemos seu interesse em nosso atendimento imobiliário. Como posso ajudar?\n\nSe preferir não receber mensagens, responda SAIR.`;
}
export function monthStart(now: Date) {
  const local = new Date(now.getTime() - 3 * 3600_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 3));
}
