type AreaValue = { toString(): string } | number | string | null | undefined;

export class InvalidAreaOptions extends Error {}

/** Semicolon-separated values keep decimal commas unambiguous. */
export function parseAreaOptions(value: FormDataEntryValue | null): number[] | undefined {
  // Older open forms must not clear existing options.
  if (value === null) return undefined;
  if (typeof value !== "string") throw new InvalidAreaOptions("Informe as metragens das plantas em números.");
  if (!value.trim()) return [];
  const parts = value.split(/[;\n]/).map((part) => part.trim());
  if (parts.length > 20 || parts.some((part) => !/^\d+(?:[.,]\d{1,2})?$/.test(part))) {
    throw new InvalidAreaOptions("Informe as metragens separadas por ponto e vírgula. Ex.: 58; 62 ou 58,5; 62.");
  }
  const values = parts.map((part) => Number(part.replace(",", ".")));
  if (values.some((area) => area <= 0 || area > 99999999.99)) {
    throw new InvalidAreaOptions("As metragens das plantas devem ser maiores que zero e até 99.999.999,99 m².");
  }
  return [...new Set(values)].sort((a, b) => a - b);
}

export function formatAreaOptions(options: readonly AreaValue[] | undefined): string | null {
  const values = [...new Set((options ?? []).map((value) => Number(value?.toString())))]
    .filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (!values.length) return null;
  const areas = values.map((value) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} m²`);
  return new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" }).format(areas);
}
