export function clientWhatsAppUrl(name: string, rawPhone: string, contacted = false, initialMessage?: string) {
  const digits = rawPhone.replace(/\D/g, "");
  const phone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  if (!/^[1-9]\d{9,14}$/.test(phone)) return null;
  if (contacted) return `https://wa.me/${phone}`;
  const message = initialMessage || `Olá, ${name.trim()}. Sou da B&B Consultoria Imobiliária. Recebemos seu interesse em nosso atendimento imobiliário. Como podemos ajudar?`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
