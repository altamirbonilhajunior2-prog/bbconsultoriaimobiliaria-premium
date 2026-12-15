export type OlxSelection = {
  code: string; title: string; description: string; photoIds: number[]; captions: string[];
  publicationType: "STANDARD" | "PREMIUM";
  features: string[];
  postalFallback?: { street: string; postalCode: string };
};
type Numeric = number | string | { toString(): string } | null;
export type OlxProperty = {
  code: string; published: boolean; status: string; purpose: string; propertyType: string;
  state: string; city: string; neighborhood: string; address: string | null; zipCode: string | null;
  price: Numeric; area: Numeric; bedrooms: number; suites: number; bathrooms: number; parking: number;
  condominium: Numeric; showCondominium: boolean; iptu: Numeric; iptuPeriod: string | null;
  images: { id: number; url: string; isAiGenerated: boolean }[];
};
export const OLX_FEED_PATH = "/integracoes/olx/imoveis.xml";
export const OLX_CONTACT = {
  name: "B&B Consultoria Imobiliária", email: "altamirbonilhajunior2@gmail.com",
  telephone: "5512978140636", website: "https://www.bbconsultoriaimoveis.com.br",
};
export function escapeXml(value: unknown): string {
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
const tag = (name: string, value: unknown, attrs = "") => `<${name}${attrs}>${escapeXml(value)}</${name}>`;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function positive(value: Numeric, code: string) {
  const n = value === null ? NaN : Number(value.toString());
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${code}: preço ou área inválido`);
  return n;
}
function postalCode(p: OlxProperty, selection: OlxSelection) {
  const f = selection.postalFallback;
  const source = p.zipCode || (f && norm(p.address || "").includes(norm(f.street)) ? f.postalCode : "");
  const digits = source.replace(/\D/g, "");
  if (!/^\d{8}$/.test(digits)) throw new Error(`${p.code}: CEP inválido`);
  return digits.slice(0, 5) + "-" + digits.slice(5);
}
function listing(p: OlxProperty, s: OlxSelection) {
  if (p.propertyType !== "APARTAMENTO" || p.state !== "SP" || !p.city.trim() || !p.neighborhood.trim()) throw new Error(`${p.code}: localização ou tipo inválido`);
  if (s.title.length < 10 || s.title.length > 100 || s.description.length < 50 || s.description.length > 3000) throw new Error(`${p.code}: texto inválido`);
  if (!["STANDARD", "PREMIUM"].includes(s.publicationType)) throw new Error("Destaque inválido");
  const price = positive(p.price, p.code), area = positive(p.area, p.code);
  for (const n of [p.bedrooms, p.suites, p.bathrooms, p.parking]) if (!Number.isInteger(n) || n < 0) throw new Error(`${p.code}: quantidade inválida`);
  if (s.photoIds.length < 1 || s.photoIds.length > 50 || new Set(s.photoIds).size !== s.photoIds.length) throw new Error(`${p.code}: fotos inválidas`);
  const photos = s.photoIds.map((id, index) => {
    const img = p.images.find(i => i.id === id);
    if (!img || img.isAiGenerated) throw new Error(`${p.code}: foto selecionada indisponível`);
    const url = new URL(img.url);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("URL inválida");
    return tag("Item", img.url, ` medium="image" caption="${escapeXml(s.captions[index] || p.code)}"${index === 0 ? ' primary="true"' : ""}`);
  });
  const fee = p.showCondominium && p.condominium !== null ? Number(p.condominium.toString()) : null;
  // YearlyTax is annual. Omit unknown periods, never infer them from the amount.
  const tax = p.iptu !== null && ["ANUAL", "MENSAL"].includes(p.iptuPeriod || "") ? Number(p.iptu.toString()) * (p.iptuPeriod === "MENSAL" ? 12 : 1) : null;
  for (const amount of [fee, tax]) if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw new Error(`${p.code}: taxa inválida`);
  const details = [tag("PropertyType", "Residential / Apartment"), tag("Description", s.description),
    tag("ListPrice", Math.trunc(price), ' currency="BRL"'), tag("LivingArea", area, ' unit="square metres"'),
    tag("Bedrooms", p.bedrooms), tag("Bathrooms", p.bathrooms), tag("Suites", p.suites), tag("Garage", p.parking, ' type="Parking Space"'),
    ...(fee !== null ? [tag("PropertyAdministrationFee", Math.trunc(fee), ' currency="BRL"')] : []),
    ...(tax !== null ? [tag("YearlyTax", Math.trunc(tax), ' currency="BRL"')] : []),
    `<Features>${s.features.map(feature => tag("Feature", feature)).join("")}</Features>`];
  // Do not expose apartment numbers, owners, internal notes, or exact coordinates.
  const location = [tag("Country", "Brasil", ' abbreviation="BR"'), tag("State", "São Paulo", ' abbreviation="SP"'),
    tag("City", p.city), tag("Neighborhood", p.neighborhood), tag("PostalCode", postalCode(p, s))];
  return ["    <Listing>", tag("ListingID", p.code), tag("Title", s.title), tag("TransactionType", "For Sale"),
    tag("PublicationType", s.publicationType), tag("DetailViewUrl", `${OLX_CONTACT.website}/imovel/${encodeURIComponent(p.code.toLowerCase())}`),
    "<Media>", ...photos, "</Media>", "<Details>", ...details, "</Details>",
    '<Location displayAddress="Neighborhood">', ...location, "</Location>", "<ContactInfo>",
    tag("Name", OLX_CONTACT.name), tag("Email", OLX_CONTACT.email), tag("Website", OLX_CONTACT.website), tag("Telephone", OLX_CONTACT.telephone),
    "</ContactInfo>", "    </Listing>"].join("\n");
}
export function buildOlxFeed(properties: OlxProperty[], selections: OlxSelection[], now = new Date()) {
  if (selections.length !== 5 || new Set(selections.map(s => s.code)).size !== 5 || selections.filter(s => s.publicationType === "PREMIUM").length > 1) throw new Error("Exatamente cinco referências e no máximo um destaque");
  const listings: string[] = [];
  for (const s of selections) {
    const matches = properties.filter(p => p.code === s.code);
    if (matches.length > 1) throw new Error("Referência duplicada");
    const p = matches[0];
    // Unpublished, sold, rented, reserved or removed properties leave the next feed.
    if (!p || !p.published || p.status !== "DISPONIVEL" || !["VENDA", "VENDA_E_LOCACAO"].includes(p.purpose)) continue;
    listings.push(listing(p, s));
  }
  return ['<?xml version="1.0" encoding="UTF-8"?>',
    '<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd">',
    "  <Header>", tag("Provider", OLX_CONTACT.name + " CRM"), tag("Email", OLX_CONTACT.email),
    tag("ContactName", OLX_CONTACT.name), tag("PublishDate", now.toISOString()), tag("Telephone", OLX_CONTACT.telephone),
    "  </Header>", "  <Listings>", ...listings, "  </Listings>", "</ListingDataFeed>", ""].join("\n");
}
export async function serveOlxFeed(enabled: boolean, read: () => Promise<OlxProperty[]>, selections: OlxSelection[]) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
  if (!enabled) return new Response("Integração ainda não ativada", { status: 503, headers });
  try {
    return new Response(buildOlxFeed(await read(), selections), { headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" } });
  } catch {
    // Never acknowledge database/validation errors as a valid empty feed.
    return new Response("Feed temporariamente indisponível", { status: 503, headers });
  }
}
