"use client";

import { advancedFilterError, conditionOptions, featureOptions, furnitureOptions, type AdvancedFilters } from "../../lib/property-advanced-filters";

const fieldClass = "mt-2 min-h-12 w-full min-w-0 rounded border border-white/20 bg-[#111] px-3 text-sm text-white outline-none focus:border-amber-400";
export default function AdvancedPropertyFilters({ value, onChange, landOnly = false }: {
  value: AdvancedFilters; onChange: (key: keyof AdvancedFilters, value: string) => void; landOnly?: boolean;
}) {
  const unit = value.unidadeTerreno === "ha" ? "ha" : "m²";
  const error = advancedFilterError(value);
  function number(key: keyof AdvancedFilters, label: string) {
    return <label className="block min-w-0 text-xs font-semibold text-amber-300">{label}<input type="number" name={key} min="0" step="any" inputMode="decimal" placeholder="Sem limite" value={value[key]} onChange={e => onChange(key, e.target.value)} className={fieldClass} /></label>;
  }
  function select(key: keyof AdvancedFilters, label: string, options: Record<string, string>, empty = "Qualquer") {
    return <label className="block min-w-0 text-xs font-semibold text-amber-300">{label}<select name={key} value={key === "unidadeTerreno" && value[key] === "m2" ? "" : value[key]} onChange={e => onChange(key, e.target.value)} className={fieldClass}>{empty && <option value="">{empty}</option>}{Object.entries(options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>;
  }
  const quantities = { "1": "1 ou mais", "2": "2 ou mais", "3": "3 ou mais", "4": "4 ou mais", "5": "5 ou mais" };
  const selected = value.caracteristicas.split(",").filter(Boolean);
  return <div className="min-w-0">
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {!landOnly && <>{number("areaMin", "Área útil/construída mínima (m²)")}{number("areaMax", "Área útil/construída máxima (m²)")}</>}
      {number("terrenoMin", `Área do terreno mínima (${unit})`)}
      {number("terrenoMax", `Área do terreno máxima (${unit})`)}
      {select("unidadeTerreno", "Unidade da área do terreno", { "": "Metros quadrados (m²)", ha: "Hectares (ha)" }, "")}
      {!landOnly && <>
        {select("vagasMin", "Vagas de garagem", quantities)}
        {select("suitesMin", "Suítes", quantities)}
        {select("banheirosMin", "Banheiros", quantities)}
        {select("mobilia", "Mobília", furnitureOptions)}
        {select("condicao", "Condição do imóvel", conditionOptions)}
      </>}
    </div>
    <fieldset className="mt-5 border-t border-white/10 pt-4">
      <legend className="text-xs font-semibold text-amber-300">Características e comodidades</legend>
      <div className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(featureOptions).map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-3 text-sm text-white"><input type="checkbox" checked={selected.includes(key)} onChange={e => onChange("caracteristicas", (e.target.checked ? [...selected, key] : selected.filter(item => item !== key)).join(","))} className="size-4 accent-amber-400" />{label}</label>)}</div>
      <input type="hidden" name="caracteristicas" value={value.caracteristicas} />
    </fieldset>
    <p className="mt-3 text-xs leading-5 text-zinc-400">As áreas são pesquisadas separadamente, sem somar construção e terreno. Comodidades podem pertencer ao imóvel ou ao condomínio. Mobília, condição e características consideram as informações cadastradas.</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
  </div>;
}
