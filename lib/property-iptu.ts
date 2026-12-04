export const iptuPeriodLabels = { MENSAL: "Mensal", ANUAL: "Anual" } as const;
export type IptuPeriodValue = keyof typeof iptuPeriodLabels;

export class InvalidIptuPeriod extends Error {}

// Older forms omit the field: preserve the saved period. Blank explicitly clears it.
export function parseIptuPeriod(value: FormDataEntryValue | null) {
  if (value === null) return undefined;
  if (value === "") return null;
  if (value === "MENSAL" || value === "ANUAL") return value;
  throw new InvalidIptuPeriod("Selecione IPTU mensal, anual ou não informado.");
}

export function iptuLabel(period: IptuPeriodValue | null | undefined) {
  return period ? `IPTU ${iptuPeriodLabels[period].toLowerCase()}` : "IPTU";
}
