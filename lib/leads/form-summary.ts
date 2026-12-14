import { OLX_LEADS_SOURCE_PREFIX } from "./olx-source";

export type FormAnswer = { question: string; answer: string };

export function leadFormSource(sourcePage: string) {
  if (sourcePage.startsWith("/google-ads/formularios/")) return "Google Ads";
  if (sourcePage.startsWith("/meta-ads/formularios/")) return "Meta Ads";
  if (sourcePage.startsWith(OLX_LEADS_SOURCE_PREFIX)) return "Grupo OLX";
  return null;
}

const internalLabels = new Set([
  "campanha/formulario", "anuncio", "conjunto", "campanha", "plataforma",
  "envio original do formulario", "observacao", "observacoes", "retorno",
]);

function normalizedLabel(label: string) {
  return label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Older integrations stored the received answers alongside delivery metadata.
// Read them without changing the saved record or combining different submissions.
export function getLeadFormSummary(sourcePage: string, notes: string | null) {
  const source = leadFormSource(sourcePage);
  if (!source) return null;
  let form: string | null = null;
  const answers: FormAnswer[] = [];
  for (const line of (notes ?? "").split(/\r?\n/)) {
    if (source === "Grupo OLX" && line.startsWith("  ") && answers.length) {
      answers[answers.length - 1].answer += "\n" + line.slice(2);
      continue;
    }
    const separator = line.includes("?: ") ? line.indexOf("?: ") + 1 : line.indexOf(": ");
    if (separator < 1) continue;
    const label = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (!value) continue;
    const key = normalizedLabel(label);
    if (key === "campanha/formulario") form = value;
    if (internalLabels.has(key) || (source === "Grupo OLX" && /^(originLeadId|originListingId)$/i.test(label)) || /(?:^|_)id$/.test(key) ||
        /^(?:utm_|gclid|gcl_id|google_key|consent|importacao|teste)/.test(key)) continue;
    const question = label.replaceAll("_", " ");
    // Meta choice exports can use numbered underscore-separated option labels.
    // Keep free text, emails and URLs exactly as received.
    const answer = source === "Meta Ads" && /^\d+\._/.test(value) && !/https?:|@/.test(value)
      ? value.replaceAll("_", " ") : value;
    answers.push({ question: question.charAt(0).toLocaleUpperCase("pt-BR") + question.slice(1), answer });
  }
  return { source, form, answers };
}
