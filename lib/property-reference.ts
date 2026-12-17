/** Match the public CRM reference, ignoring case and whitespace. */
export function normalizePropertyReference(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export function publicReferenceWhere(value: string) {
  const reference = normalizePropertyReference(value);
  if (!/^[A-Z0-9]{1,30}$/.test(reference)) return null;
  return {
    published: true,
    code: { equals: reference, mode: "insensitive" as const },
  };
}
