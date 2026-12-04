type PropertyPriceVisibility = {
  propertyType: string;
  category: string;
  showCondominium?: boolean;
  showPricePerSquareMeter?: boolean;
};

export function priceVisibilityControls(propertyType: string, category: string) {
  const rural = propertyType.toUpperCase() === "RURAL" && category === "Área Rural";
  const standardHouse = propertyType.toUpperCase() === "CASA" && category === "Padrão";
  return { condominium: rural || standardHouse, pricePerSquareMeter: rural };
}

export function publicPriceVisibility(property: PropertyPriceVisibility) {
  const controls = priceVisibilityControls(property.propertyType, property.category);
  return {
    condominium: !controls.condominium || property.showCondominium !== false,
    pricePerSquareMeter: !controls.pricePerSquareMeter || property.showPricePerSquareMeter !== false,
  };
}

// Missing fields preserve saved choices, including submissions from older forms.
// This patch contains only presentation flags; monetary values are never cleared.
export function priceVisibilityUpdate(form: FormData, propertyType: string, category: string) {
  const controls = priceVisibilityControls(propertyType, category);
  const patch: { showCondominium?: boolean; showPricePerSquareMeter?: boolean } = {};
  for (const [field, enabled] of [
    ["showCondominium", controls.condominium],
    ["showPricePerSquareMeter", controls.pricePerSquareMeter],
  ] as const) {
    const value = form.get(field);
    if (enabled && (value === "true" || value === "false")) patch[field] = value === "true";
  }
  return patch;
}
