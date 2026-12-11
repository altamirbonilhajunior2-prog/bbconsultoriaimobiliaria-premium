import type { SheetItem, SheetModel } from "../pdf/sheet-model";

export const signingKinds = ["visita", "proposta", "proposta-locacao"] as const;
export type SigningKind = typeof signingKinds[number];
export const requiredSignatures: Record<SigningKind, string[]> = {
  visita: ["visitorSignature", "responsibleSignature"],
  proposta: ["proposerSignature", "agentSignature"],
  "proposta-locacao": ["tenantSignature", "agentSignature"],
};
const signatureNames: Record<SigningKind, string[]> = {
  ...requiredSignatures,
  proposta: ["proposerSignature", "ownerSignature", "agentSignature"],
  "proposta-locacao": ["tenantSignature", "ownerSignature", "agentSignature"],
};
export class SigningError extends Error {}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new SigningError("Ficha inválida.");
  return value as Record<string, unknown>;
}
function text(value: unknown, max = 5000): string {
  if (typeof value !== "string" || value.length > max) throw new SigningError("Há um campo inválido ou muito longo na ficha.");
  return value;
}
export function parseSigningKind(value: unknown): SigningKind {
  if (!signingKinds.includes(value as SigningKind)) throw new SigningError("Tipo de ficha inválido.");
  return value as SigningKind;
}
/** A separate copy of the sheet, never a live client or property record. */
export function parseSigningModel(raw: unknown, kind: SigningKind, code: string, allowBlankName = false): SheetModel {
  const source = record(raw);
  if (!Array.isArray(source.sections) || !source.sections.length || source.sections.length > 25) throw new SigningError("Ficha inválida.");
  const names = new Set<string>();
  let count = 0;
  const sections = source.sections.map(rawSection => {
    const section = record(rawSection);
    if (!Array.isArray(section.items) || !section.items.length) throw new SigningError("Seção vazia na ficha.");
    const items: SheetItem[] = section.items.map(rawItem => {
      if (++count > 180) throw new SigningError("Ficha muito extensa.");
      const item = record(rawItem);
      const itemKind = text(item.kind, 20) as SheetItem["kind"];
      if (!["info", "text", "checkbox", "radio", "select", "signature"].includes(itemKind)) throw new SigningError("Campo inválido.");
      const name = text(item.name, 100);
      if (itemKind !== "info") {
        if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name) || names.has(name)) throw new SigningError("Campo duplicado ou inválido.");
        names.add(name);
      }
      if (itemKind === "signature" && !signatureNames[kind].includes(name)) throw new SigningError("Assinatura inválida.");
      const options = item.options === undefined ? undefined : (() => {
        if (!Array.isArray(item.options) || item.options.length > 80) throw new SigningError("Opções inválidas.");
        return item.options.map(raw => { const option = record(raw); return { value: text(option.value, 180), label: text(option.label, 180) }; });
      })();
      const value = itemKind === "signature" ? "" : text(item.value);
      if ((itemKind === "radio" || itemKind === "select") && (!options?.length || (value && !options.some(o => o.value === value)))) throw new SigningError("Seleção inválida.");
      return { kind: itemKind, name, label: text(item.label, 220), value, wide: !!item.wide, multiline: !!item.multiline, checked: !!item.checked, ...(options ? { options } : {}) };
    });
    return { title: text(section.title, 160), items };
  });
  const all = sections.flatMap(s => s.items);
  if (!requiredSignatures[kind].every(name => all.some(i => i.kind === "signature" && i.name === name))) throw new SigningError("Faltam os campos de assinatura do cliente e do corretor.");
  const clientName = kind === "visita" ? "visitorName" : kind === "proposta" ? "proposerName" : "tenantName";
  if (!all.some(i => i.name === clientName && (allowBlankName || i.value.trim()))) throw new SigningError("Preencha o nome do cliente antes de assinar.");
  if (source.notes !== undefined && (!Array.isArray(source.notes) || source.notes.length > 30)) throw new SigningError("Observações inválidas.");
  const notes = (source.notes as unknown[] | undefined)?.map(n => text(n, 10000));
  const title = kind === "visita" ? "Ficha de visita" : kind === "proposta" ? "Proposta de compra" : "Proposta de locação";
  const model = { title, code, sections, notes };
  if (JSON.stringify(model).length > 100000) throw new SigningError("Ficha muito extensa.");
  return model;
}

export function isEditableSigningItem(item: SheetItem) {
  return ["text", "checkbox", "radio", "select"].includes(item.kind) && item.name !== "agentId";
}

export function isRequiredSigningItem(kind: SigningKind, name: string) {
  const required: Record<SigningKind, string[]> = {
    visita: ["visitorName", "visitDate"],
    proposta: ["proposerName", "offeredValue"],
    "proposta-locacao": ["tenantName", "offeredRentValue"],
  };
  return required[kind].includes(name);
}

export function signingValues(model: SheetModel): Record<string, string | boolean> {
  return Object.fromEntries(model.sections.flatMap(s => s.items).filter(isEditableSigningItem)
    .map(item => [item.name, item.kind === "checkbox" ? !!item.checked : item.value]));
}

/** Accept values only for fields already present in the broker's snapshot. */
export function applySigningValues(model: SheetModel, kind: SigningKind, raw: unknown): SheetModel {
  const values = raw === undefined ? {} : record(raw); // Older open tabs remain compatible.
  const allowed = model.sections.flatMap(s => s.items).filter(isEditableSigningItem);
  if (Object.keys(values).some(key => !allowed.some(item => item.name === key))) throw new SigningError("Campo não previsto para preenchimento nesta ficha.");
  const edited = { ...model, sections: model.sections.map(section => ({ ...section, items: section.items.map(item => {
    if (!Object.hasOwn(values, item.name) || !isEditableSigningItem(item)) return item;
    const value = values[item.name];
    if (item.kind === "checkbox") {
      if (typeof value !== "boolean") throw new SigningError("Opção inválida.");
      return { ...item, checked: value };
    }
    return { ...item, value: text(value) };
  }) })) };
  const parsed = parseSigningModel(edited, kind, model.code);
  const missing = parsed.sections.flatMap(s => s.items).filter(item => isRequiredSigningItem(kind, item.name) && !item.value.trim());
  if (missing.length) throw new SigningError(`Preencha: ${missing.map(item => item.label).join(", ")}.`);
  return parsed;
}

export function attachSignatures(model: SheetModel, kind: SigningKind, raw: unknown): SheetModel {
  const values = record(raw);
  const actual = model.sections.flatMap(s => s.items).filter(i => i.kind === "signature").map(i => i.name);
  if (Object.keys(values).some(key => !actual.includes(key))) throw new SigningError("Assinatura não prevista nesta ficha.");
  for (const name of requiredSignatures[kind]) if (!values[name]) throw new SigningError("Cliente e corretor precisam assinar antes de concluir.");
  return { ...model, sections: model.sections.map(s => ({ ...s, items: s.items.map(item => {
    if (item.kind !== "signature") return item;
    const value = values[item.name] || "";
    if (typeof value !== "string" || value.length > 250000 || (value && !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))) throw new SigningError("Assinatura inválida. Limpe o campo e assine novamente.");
    return { ...item, value };
  }) })) };
}
