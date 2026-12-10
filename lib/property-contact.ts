type PropertyContact = {
  code?: string;
  title: string;
  purpose: "VENDA" | "LOCACAO" | "VENDA_E_LOCACAO";
  developmentName?: string;
};

export type PropertyContactCopy = {
  heading: string;
  description: string;
  button: string;
  message: string;
};

// Empreendimentos com material de plantas disponível para atendimento.
const developments: Record<string, string> = {
  BBA002: "Pátio SJC",
  BBA109: "Alta Vista",
};

export function propertyContactCopy(property: PropertyContact): PropertyContactCopy {
  const reference = property.code ? ` Referência: ${property.code}.` : "";
  const development = property.developmentName || developments[property.code ?? ""];

  if (property.purpose === "VENDA" && development) {
    return {
      heading: "Gostou deste empreendimento?",
      description: "Receba as plantas, consulte as unidades disponíveis e conheça as condições de compra. A B&B te ajuda a encontrar a opção que combina com você.",
      button: "Receber plantas e condições",
      message: `Olá! Vi o ${development} no portal da B&B e gostaria de receber as plantas e conhecer as unidades disponíveis e as condições de compra.${reference}`,
    };
  }

  const conditions = property.purpose === "LOCACAO"
    ? "locação"
    : property.purpose === "VENDA_E_LOCACAO" ? "compra ou locação" : "compra";

  return {
    heading: "Quer saber mais sobre este imóvel?",
    description: `Deixe seu contato que a B&B fala com você para tirar suas dúvidas e apresentar todos os detalhes e as condições de ${conditions}.`,
    button: "Quero mais informações",
    message: `Olá! Vi este imóvel no portal da B&B: ${property.title}.${reference} Gostaria de tirar minhas dúvidas e conhecer todos os detalhes e as condições de ${conditions}.`,
  };
}
