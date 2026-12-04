"use client";

import { useState } from "react";
import { priceVisibilityControls } from "../../../lib/property-price-visibility";

export default function PropertyPriceVisibilityFields({
  propertyType,
  category,
  showCondominium = true,
  showPricePerSquareMeter = true,
}: {
  propertyType: string;
  category: string;
  showCondominium?: boolean;
  showPricePerSquareMeter?: boolean;
}) {
  const [condominium, setCondominium] = useState(showCondominium);
  const [squareMeter, setSquareMeter] = useState(showPricePerSquareMeter);
  const controls = priceVisibilityControls(propertyType, category);
  if (!controls.condominium && !controls.pricePerSquareMeter) return null;

  return (
    <div className="mt-5 space-y-3">
      {controls.condominium && (
        <label className="flex items-center gap-3 text-sm text-zinc-300">
          <input type="hidden" name="showCondominium" value={String(condominium)} />
          <input type="checkbox" checked={condominium} onChange={(event) => setCondominium(event.target.checked)} className="h-4 w-4 accent-amber-500" />
          Exibir valor do condomínio no anúncio
        </label>
      )}
      {controls.pricePerSquareMeter && (
        <label className="flex items-center gap-3 text-sm text-zinc-300">
          <input type="hidden" name="showPricePerSquareMeter" value={String(squareMeter)} />
          <input type="checkbox" checked={squareMeter} onChange={(event) => setSquareMeter(event.target.checked)} className="h-4 w-4 accent-amber-500" />
          Exibir valor do m² no anúncio
        </label>
      )}
      <p className="text-xs text-zinc-500">Desmarcar oculta a informação no anúncio e mantém os valores salvos no CRM.</p>
    </div>
  );
}
