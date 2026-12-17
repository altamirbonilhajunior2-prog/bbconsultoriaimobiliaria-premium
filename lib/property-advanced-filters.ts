export const advancedFilterKeys = ["areaMin", "areaMax", "terrenoMin", "terrenoMax", "unidadeTerreno", "vagasMin", "suitesMin", "banheirosMin", "mobilia", "condicao", "caracteristicas"] as const;
export type AdvancedFilters = Record<(typeof advancedFilterKeys)[number], string>;
type Numeric = number | { toString(): string } | null | undefined;
export type AdvancedProperty = {
  propertyType: string; area: Numeric; areaOptions?: Numeric[]; landArea: Numeric;
  parking?: number; suites?: number; bathrooms?: number; features?: string[];
  tag?: string | null; opportunityProfiles?: string[];
};
export const featureOptions = {
  piscina: "Piscina", gourmet: "Espaço gourmet", varanda: "Varanda gourmet",
  churrasqueira: "Churrasqueira", elevador: "Elevador", ar: "Ar-condicionado",
  academia: "Academia", portaria: "Portaria 24 horas",
} as const;
export const furnitureOptions = { mobiliado: "Mobiliado", sem: "Sem mobília", planejados: "Com móveis planejados" };
export const conditionOptions = { pronto: "Pronto", construcao: "Em construção", lancamento: "Lançamento" };
const normalized = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function readAdvancedFilters(params: Record<string, string | string[] | undefined>): AdvancedFilters {
  return Object.fromEntries(advancedFilterKeys.map(key => {
    const raw = params[key];
    return [key, (Array.isArray(raw) ? (key === "caracteristicas" ? raw.join(",") : raw[0] ?? "") : raw ?? "").trim().slice(0, 250)];
  })) as AdvancedFilters;
}
export function hasAdvancedFilters(filters: AdvancedFilters) {
  return advancedFilterKeys.some(key => key !== "unidadeTerreno" && !!filters[key]);
}
function bounds(min: string, max: string) {
  return [min ? Number(min.replace(",", ".")) : 0, max ? Number(max.replace(",", ".")) : Infinity];
}
export function advancedFilterError(filters: AdvancedFilters) {
  for (const [min, max, label] of [["areaMin", "areaMax", "área útil/construída"], ["terrenoMin", "terrenoMax", "área do terreno"]] as const) {
    const [low, high] = bounds(filters[min], filters[max]);
    if (!Number.isFinite(low) || low < 0 || (filters[max] && !Number.isFinite(high)) || high < 0) return `Informe uma ${label} válida, maior ou igual a zero.`;
    if (low > high) return `Na ${label}, o mínimo não pode ser maior que o máximo.`;
  }
  for (const key of ["vagasMin", "suitesMin", "banheirosMin"] as const) if (filters[key] && (!/^\d+$/.test(filters[key]) || Number(filters[key]) > 100)) return "Confira as quantidades de vagas, suítes e banheiros.";
  if (filters.unidadeTerreno && !["m2", "ha"].includes(filters.unidadeTerreno)) return "Selecione m² ou hectares para o terreno.";
  return "";
}
function inRange(values: Numeric[], min: string, max: string, scale = 1) {
  if (!min && !max) return true;
  const [low, high] = bounds(min, max);
  return values.some(value => {
    const n = value == null ? NaN : Number(value.toString());
    return Number.isFinite(n) && n > 0 && n + 1e-8 >= low * scale && n - 1e-8 <= high * scale;
  });
}
// Only explicit registered characteristics qualify. Absence of information is not a negative answer.
function positiveFeature(features: string[], pattern: RegExp) {
  return features.some(feature => {
    const text = normalized(feature);
    return pattern.test(text) && !/\b(sem|nao|ausencia|possibilidade|previsao|prevista|preparacao|infraestrutura|projeto)\b/.test(text);
  });
}
const featurePatterns: Record<keyof typeof featureOptions, RegExp> = {
  piscina: /\bpiscina\b/, gourmet: /\b(espaco|area|espaco de) gourmet\b/,
  varanda: /\b(varanda|sacada) gourmet\b/, churrasqueira: /\bchurrasqueira\b/,
  elevador: /\belevador(?:es)?\b/, ar: /\bar[- ]condicionado\b/,
  academia: /\b(academia|fitness)\b/, portaria: /\bportaria\b.*\b24\s*h(?:oras)?\b/,
};
export function matchesAdvancedFilters(property: AdvancedProperty, filters: AdvancedFilters) {
  if (advancedFilterError(filters)) return false;
  if (!inRange([property.area, ...(property.areaOptions ?? [])], filters.areaMin, filters.areaMax)) return false;
  if (!inRange([property.landArea], filters.terrenoMin, filters.terrenoMax, filters.unidadeTerreno === "ha" ? 10000 : 1)) return false;
  for (const [key, value] of [["vagasMin", property.parking], ["suitesMin", property.suites], ["banheirosMin", property.bathrooms]] as const) {
    if (filters[key] && (value == null || value < Number(filters[key]))) return false;
  }
  const features = property.features ?? [];
  if (filters.mobilia) {
    if (filters.mobilia === "mobiliado") {
      if (!positiveFeature(features, /\b(mobiliad[oa]|porteira fechada|totalmente mobilhad[oa])\b/) || features.some(f => /\b(semi[- ]?mobiliad[oa]|parcialmente mobiliad[oa])\b/.test(normalized(f)))) return false;
    } else if (filters.mobilia === "sem") {
      if (!features.some(f => /^(sem (mobilia|moveis)|nao mobiliad[oa]|imovel sem mobilia)[.!]?$/.test(normalized(f)))) return false;
    } else if (filters.mobilia === "planejados") {
      if (!positiveFeature(features, /\b(planejad[oa]s|moveis sob medida)\b/)) return false;
    } else return false;
  }
  if (filters.condicao) {
    const conditionFeatures = [...features, property.tag ?? ""];
    if (filters.condicao === "pronto") {
      if (!positiveFeature(conditionFeatures, /\b(pront[oa]( para morar)?|obra concluida|construcao concluida)\b/) || positiveFeature(conditionFeatures, /\b(em construcao|em obras)\b/)) return false;
    } else if (filters.condicao === "construcao") {
      if (!positiveFeature(conditionFeatures, /\b(em construcao|em obras|obra em andamento)\b/)) return false;
    } else if (filters.condicao === "lancamento") {
      if (!property.opportunityProfiles?.includes("LANCAMENTO") && !positiveFeature(conditionFeatures, /\b(lancamento|pre[- ]lancamento)\b/)) return false;
    } else return false;
  }
  for (const selected of filters.caracteristicas.split(",").filter(Boolean)) {
    if (!Object.hasOwn(featurePatterns, selected) || !positiveFeature(features, featurePatterns[selected as keyof typeof featurePatterns])) return false;
  }
  return true;
}
export function clearBuildingFilters(filters: AdvancedFilters): AdvancedFilters {
  return { ...filters, areaMin: "", areaMax: "", suitesMin: "", banheirosMin: "", vagasMin: "", mobilia: "", condicao: "" };
}
