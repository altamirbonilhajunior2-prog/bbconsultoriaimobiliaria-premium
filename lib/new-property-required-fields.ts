export type MissingPropertyField = { name: string; label: string };

/** Mirrors existing mandatory inputs; optional property details stay optional. */
export function missingNewPropertyFields(
  data: FormData,
  requireCaptor: boolean,
): MissingPropertyField[] {
  const text = (name: string) => {
    const value = data.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const required: MissingPropertyField[] = [
    { name: "title", label: "Título do imóvel" },
    { name: "ownerId", label: "Proprietário" },
    ...(requireCaptor ? [{ name: "captorId", label: "Angariador principal" }] : []),
    { name: "purpose", label: "Finalidade" },
    { name: "propertyType", label: "Tipo de imóvel" },
    { name: "category", label: "Categoria" },
    { name: "status", label: "Status" },
    { name: "state", label: "Estado" },
    { name: "city", label: "Cidade" },
    { name: "neighborhood", label: "Bairro" },
  ];
  const missing = required.filter(field => !text(field.name));
  if (!text("address") && !text("zipCode")) {
    missing.push({ name: "address", label: "Endereço ou CEP (basta um dos dois)" });
  }
  return missing;
}

export function missingPropertyMessage(fields: MissingPropertyField[]): string {
  return `Preencha apenas os campos obrigatórios que faltam: ${fields.map(field => field.label).join("; ")}.`;
}
