"use client";

import type { SheetItem } from "../../lib/pdf/sheet-model";
import { isRequiredSigningItem, type SigningKind } from "../../lib/signing/model";

const control = "mt-2 min-h-12 w-full rounded-lg border border-zinc-400 bg-white px-3 py-3 text-base text-zinc-950 focus:border-amber-600 focus:outline-amber-600";

export default function SigningFields({ item, kind, onChange }: { item: SheetItem; kind: SigningKind; onChange: (value: string | boolean) => void }) {
  if (item.kind === "checkbox") return <label className="flex min-h-12 items-center gap-3 rounded border border-zinc-300 p-3">
    <input type="checkbox" checked={!!item.checked} onChange={e => onChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-amber-600" />{item.label}
  </label>;
  const required = isRequiredSigningItem(kind, item.name);
  if (item.kind === "radio") return <fieldset><legend className="text-sm font-medium text-zinc-700">{item.label}</legend>
    <div className="mt-2 flex flex-wrap gap-2">{item.options?.map(option => <label key={option.value} className="flex min-h-12 items-center gap-3 rounded border border-zinc-300 p-3">
      <input type="radio" name={item.name} value={option.value} checked={item.value === option.value} onChange={() => onChange(option.value)} className="h-5 w-5 shrink-0 accent-amber-600" />{option.label}
    </label>)}</div>
    {item.value && <button type="button" onClick={() => onChange("")} className="min-h-11 text-sm underline">Limpar seleção</button>}
  </fieldset>;
  return <label className="block text-sm font-medium text-zinc-700">{item.label}{required ? " *" : ""}
    {item.kind === "select" ? <select value={item.value} onChange={e => onChange(e.target.value)} className={control}>
      {!item.options?.some(option => option.value === "") && <option value="">Selecione</option>}
      {item.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select> : item.multiline ? <textarea value={item.value} onChange={e => onChange(e.target.value)} maxLength={5000} rows={4} required={required} className={control} />
      : <input value={item.value} onChange={e => onChange(e.target.value)} maxLength={5000} required={required} type={/Email$/.test(item.name) ? "email" : /Phone$/.test(item.name) ? "tel" : "text"} placeholder={/Date$/.test(item.name) ? "dd/mm/aaaa" : undefined} className={control} />}
  </label>;
}
