import { advancedFilterKeys, matchesAdvancedFilters, readAdvancedFilters, type AdvancedProperty } from "../property-advanced-filters";
import { matchesAdminPropertySearch } from "./property-search";

export const filterKeys = ["q", "finalidade", "tipo", "categoria", "estado", "cidade", "bairro", "condominio", "dormitorios", "valorMin", "valorMax", "uso", "perfil", "status", "publicacao", "destaque", "corretor", ...advancedFilterKeys] as const;
export type PropertyFilters = Record<(typeof filterKeys)[number], string>;
export type PropertyFacets = { state: string; city: string; neighborhood: string; development: string | null; propertyType: string; category: string; captor?: { id: number; name: string } | null; coCaptor?: { id: number; name: string } | null };
type NumericValue = { toString(): string } | number | null;
type FilterableProperty = PropertyFacets & AdvancedProperty & {
  code: string; title: string; purpose: string; propertyUse: string | null;
  opportunityProfiles: string[]; bedrooms: number; status: string;
  published: boolean; highlight: boolean; price: NumericValue; rentalPrice: NumericValue;
  area: NumericValue; landArea: NumericValue; areaOptions: NumericValue[];
};

export const adminPropertyTypes: Record<string, string> = { CASA: "Casa", APARTAMENTO: "Apartamento", PREDIO: "Prédio", POUSADA: "Pousada", HOTEL: "Hotel", TERRENO: "Terreno", COMERCIAL: "Comercial", RURAL: "Rural" };
export const adminPropertyStatuses: Record<string, string> = { DISPONIVEL: "Disponível", RESERVADO: "Reservado", VENDIDO: "Vendido", ALUGADO: "Alugado", EM_ANALISE: "Em análise" };
export const adminOpportunityProfiles: Record<string, string> = { MORADIA: "Moradia", INVESTIMENTO: "Investimento", RENDA: "Renda", VALORIZACAO: "Valorização", LANCAMENTO: "Lançamento" };

export function readPropertyFilters(params: Record<string, string | string[] | undefined>): PropertyFilters {
  return { ...Object.fromEntries(filterKeys.map(key => {
    const value = params[key];
    return [key, (Array.isArray(value) ? value[0] ?? "" : value ?? "").trim().slice(0, 180)];
  })), ...readAdvancedFilters(params) } as PropertyFilters;
}

export function normalizeFilter(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
}

export function sortedFilterOptions(values: (string | null)[]) {
  const unique = new Map<string, string>();
  for (const value of values) if (value?.trim()) unique.set(normalizeFilter(value), value.trim());
  return [...unique.values()].sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true }));
}

function matchesText(value: string | null, filter: string) {
  return !filter || normalizeFilter(value ?? "") === normalizeFilter(filter);
}

function matchesRange(values: NumericValue[], min: string, max: string) {
  if (!min && !max) return true;
  const lower = min ? Number(min.replace(",", ".")) : 0;
  const upper = max ? Number(max.replace(",", ".")) : Infinity;
  if (!Number.isFinite(lower) || lower < 0 || Number.isNaN(upper) || upper < lower || (max && !Number.isFinite(upper))) return false;
  return values.some(value => value !== null && Number.isFinite(Number(value.toString())) && Number(value.toString()) > 0 && Number(value.toString()) >= lower && Number(value.toString()) <= upper);
}

export function matchesAdminPropertyFilters(property: FilterableProperty, filters: PropertyFilters) {
  if (!matchesAdminPropertySearch(property, filters.q)) return false;
  if (filters.finalidade && property.purpose !== filters.finalidade && !(property.purpose === "VENDA_E_LOCACAO" && ["VENDA", "LOCACAO"].includes(filters.finalidade))) return false;
  const textFields = { tipo: property.propertyType, categoria: property.category, estado: property.state, cidade: property.city, bairro: property.neighborhood, condominio: property.development, uso: property.propertyUse, status: property.status };
  for (const key of Object.keys(textFields) as (keyof typeof textFields)[]) if (!matchesText(textFields[key], filters[key])) return false;
  if (filters.perfil && !property.opportunityProfiles.includes(filters.perfil)) return false;
  if (filters.dormitorios && (filters.dormitorios.endsWith("+") ? property.bedrooms < Number.parseInt(filters.dormitorios, 10) : property.bedrooms !== Number(filters.dormitorios))) return false;
  if (filters.publicacao && filters.publicacao !== (property.published ? "publicado" : "nao-publicado")) return false;
  if (filters.destaque && filters.destaque !== (property.highlight ? "sim" : "nao")) return false;
  const prices = filters.finalidade === "LOCACAO" || property.purpose === "LOCACAO" ? [property.rentalPrice] : filters.finalidade === "VENDA" || property.purpose === "VENDA" ? [property.price] : [property.price, property.rentalPrice];
  if (!matchesRange(prices, filters.valorMin, filters.valorMax)) return false;
  if (filters.corretor && ![property.captor?.id, property.coCaptor?.id].some(id => String(id) === filters.corretor)) return false;
  return matchesAdvancedFilters(property, filters);
}
