"use client";

import Link from "next/link";
import { useState } from "react";
import { adminOpportunityProfiles, adminPropertyStatuses, adminPropertyTypes, normalizeFilter, sortedFilterOptions, type PropertyFacets, type PropertyFilters as Filters } from "../../../lib/admin/property-filters";
import { propertyUseLabels } from "../../../lib/property-use";

const fieldClass = "mt-2 min-h-12 w-full min-w-0 rounded border border-white/20 bg-[#111] px-3 text-sm text-white outline-none focus:border-amber-500";
const moreKeys = ["uso", "perfil", "areaMin", "areaMax", "status", "publicacao", "destaque"] as const;

export default function PropertyFilters({ initial, properties, count, total }: { initial: Filters; properties: PropertyFacets[]; count: number; total: number }) {
  const [filters, setFilters] = useState(initial);
  const [expanded, setExpanded] = useState(moreKeys.some(key => !!initial[key]));
  function change(key: keyof Filters, value: string) {
    setFilters(current => {
      const next = { ...current, [key]: value };
      if (key === "estado") { next.cidade = ""; next.bairro = ""; next.condominio = ""; }
      if (key === "cidade") { next.bairro = ""; next.condominio = ""; }
      if (key === "bairro") next.condominio = "";
      if (key === "tipo") next.categoria = "";
      return next;
    });
  }
  const inState = properties.filter(p => !filters.estado || normalizeFilter(p.state) === normalizeFilter(filters.estado));
  const inCity = inState.filter(p => !filters.cidade || normalizeFilter(p.city) === normalizeFilter(filters.cidade));
  const inNeighborhood = inCity.filter(p => !filters.bairro || normalizeFilter(p.neighborhood) === normalizeFilter(filters.bairro));
  function select(key: keyof Filters, label: string, options: Record<string, string>, empty = "Todos") {
    const entries = Object.entries(options);
    if (filters[key] && !entries.some(([value]) => value === filters[key])) entries.push([filters[key], filters[key]]);
    return <label className="block min-w-0 text-xs font-semibold text-amber-300">{label}<select name={key} value={filters[key]} onChange={e => change(key, e.target.value)} className={fieldClass}><option value="">{empty}</option>{entries.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
  }
  const options = (values: (string | null)[]) => Object.fromEntries(sortedFilterOptions(values).map(value => [value, value]));
  function number(key: keyof Filters, label: string) {
    return <label className="block min-w-0 text-xs font-semibold text-amber-300">{label}<input name={key} type="number" min="0" step="0.01" inputMode="decimal" value={filters[key]} onChange={e => change(key, e.target.value)} placeholder="Sem limite" className={fieldClass} /></label>;
  }
  return (
    <form action="/admin/imoveis" method="get" role="search" aria-label="Pesquisar imóveis no CRM" className="mt-8 border border-amber-500/20 bg-[#0b0b0b] p-5">
      <label className="block text-sm font-semibold text-amber-400">Buscar por referência, título ou condomínio<input name="q" type="search" value={filters.q} onChange={e => change("q", e.target.value)} maxLength={180} placeholder="Ex.: BBA023 ou nome do condomínio" className={fieldClass} /></label>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {select("finalidade", "Finalidade", { VENDA: "Venda", LOCACAO: "Locação", VENDA_E_LOCACAO: "Venda e locação" }, "Todas as finalidades")}
        {select("tipo", "Tipo de imóvel", adminPropertyTypes, "Todos os tipos")}
        {select("categoria", "Categoria", options(properties.filter(p => !filters.tipo || p.propertyType === filters.tipo).map(p => p.category)), "Todas as categorias")}
        {select("estado", "Estado", options(properties.map(p => p.state)), "Todos os estados")}
        {select("cidade", "Cidade", options(inState.map(p => p.city)), "Todas as cidades")}
        {select("bairro", "Bairro", options(inCity.map(p => p.neighborhood)), "Todos os bairros")}
        {select("condominio", "Condomínios/Edifícios", options(inNeighborhood.map(p => p.development)), "Todos os empreendimentos")}
        {select("dormitorios", "Dormitórios", { "1": "1 dormitório", "2": "2 dormitórios", "3": "3 dormitórios", "4+": "4 ou mais dormitórios" }, "Qualquer quantidade")}
        {number("valorMin", "Valor mínimo (R$)")}
        {number("valorMax", "Valor máximo (R$)")}
      </div>
      <p className="mt-3 text-xs text-zinc-400">Em Locação, o valor é o aluguel mensal. Selecione a finalidade para comparar a faixa desejada.</p>
      <button type="button" aria-expanded={expanded} aria-controls="admin-more-filters" onClick={() => setExpanded(!expanded)} className="mt-4 min-h-11 text-sm font-semibold text-amber-400">{expanded ? "Menos filtros −" : "Mais filtros +"}</button>
      <div id="admin-more-filters" hidden={!expanded}>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {select("uso", "Uso", propertyUseLabels, "Todos os usos")}
          {select("perfil", "Perfil de oportunidade", adminOpportunityProfiles, "Todos os perfis")}
          {number("areaMin", "Área mínima (m²)")}
          {number("areaMax", "Área máxima (m²)")}
          {select("status", "Status", adminPropertyStatuses, "Todos os status")}
          {select("publicacao", "Publicação", { publicado: "Publicados", "nao-publicado": "Não publicados" }, "Todos")}
          {select("destaque", "Destaque no portal", { sim: "Em destaque", nao: "Sem destaque" }, "Todos")}
        </div>
        <p className="mt-3 text-xs text-zinc-400">Para terrenos e rurais, a metragem considera a área do terreno. Nos demais imóveis, considera a área cadastrada e as plantas disponíveis.</p>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className="min-h-12 rounded bg-amber-500 px-6 text-sm font-bold text-black hover:bg-amber-400">Buscar imóveis</button>
        <Link href="/admin/imoveis" className="inline-flex min-h-12 items-center px-3 text-sm text-zinc-300 underline">Limpar filtros</Link>
      </div>
      <p role="status" className="mt-3 text-xs text-zinc-400">Exibindo {count} de {total} imóveis. Os indicadores abaixo mostram o total do cadastro.</p>
    </form>
  );
}
