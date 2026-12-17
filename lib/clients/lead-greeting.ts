import { getLeadFormSummary } from "../leads/form-summary";

export type LeadGreetingContext = {
  sourcePage: string;
  notes: string | null;
  propertyCode?: string;
  propertyTitle?: string;
  consultantName?: string | null;
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function clean(value: string) {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}

// Only recognized preference fields enter a greeting. Never copy the complete
// notes, contact details, internal IDs or attendance history to WhatsApp.
function preference(value: string) {
  const result = clean(value).replace(/^\d+\.\s*_?/, "");
  if (result.length > 240 || /https?:\/\/|@/.test(result)) return "";
  if (/^(?:n[aã]o (?:sei|informado|informou)|prefiro n[aã]o|sem prefer[eê]ncia|a definir)/i.test(result)) return "";
  return result.includes(" ") ? result : result.replaceAll("_", " ");
}

export function greetingForTime(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", hour: "numeric", hourCycle: "h23",
  }).format(now));
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export function leadGreeting(name: string, context: LeadGreetingContext, now = new Date()) {
  const greeting = greetingForTime(now);
  const firstName = clean(name).split(" ")[0];
  const consultant = clean(context.consultantName ?? "");
  const introduction = /\b(?:bonilha|altamir)\b/i.test(consultant)
    ? "Sou o Bonilha, da B&B Consultoria Imobiliária."
    : consultant
      ? `Sou ${consultant.split(" ")[0]}, da B&B Consultoria Imobiliária.`
      : "Aqui é da B&B Consultoria Imobiliária.";
  const opening = `Olá${firstName ? `, ${firstName}` : ""}! ${greeting}, tudo bem? ${introduction}`;
  const summary = getLeadFormSummary(context.sourcePage, context.notes);
  const fields: Record<string, string> = {};
  // OLX free-form messages are not questionnaire answers.
  if (summary && summary.source !== "Grupo OLX") {
    for (const { question, answer } of summary.answers) {
      const q = normalize(question).replaceAll("_", " ");
      let key = "";
      if (/como.*prefere.*continuar|interesse.*(?:residencia|imovel)/.test(q)) key = "continuation";
      else if (/comprar ou alugar|compra ou locacao/.test(q)) key = "transaction";
      else if (/finalidade|morar ou investir|moradia ou investimento/.test(q)) key = "purpose";
      else if (/prazo|momento.*busca|quando.*(?:compra|comprar|mudar)/.test(q)) key = "timing";
      else if (/renda|salario|cpf|entrada|pagamento|financiamento/.test(q)) continue;
      else if (/faixa.*(?:preco|valor|investimento)|orcamento/.test(q)) key = "budget";
      else if (/tipo de imovel|perfil de imovel|perfil desejado/.test(q)) key = "profile";
      else if (/dormitorio|quarto|metragem/.test(q)) key = "rooms";
      else if (/localizacao|cidade|bairro/.test(q)) key = "location";
      const value = preference(answer);
      if (key && value && !fields[key]) fields[key] = value;
    }
  }
  const transaction = normalize(fields.transaction ?? "");
  const rent = /^(?:alugar|aluguel|locacao)$/.test(transaction);
  const buy = /^(?:comprar|compra|venda)$/.test(transaction);
  const purpose = normalize(fields.purpose ?? "");
  const purposeText = /^(?:moradia|morar)$/.test(purpose) ? "para morar" : /^(?:investimento|investir)$/.test(purpose) ? "para investir" : "";
  const code = clean(context.propertyCode ?? "").toUpperCase();
  const property = code && code !== "GERAL" && /^[A-Z0-9_-]{1,30}$/i.test(code);
  const paragraphs = [opening];
  if (property) {
    const title = clean(context.propertyTitle ?? "");
    const houseLocation = title.match(/^Casa (?:à venda(?: ou para locação)?|para locação) (.+)$/i)?.[1];
    const interest = code === "BBA109"
      ? "no Alta Vista, no Urbanova"
      : code === "BBA137"
        ? "no Belle Mont, em Campos do Jordão"
        : houseLocation && title.length <= 180 ? `na casa ${houseLocation}`
          : title && title.length <= 180 ? `em ${title} (${code})` : `no imóvel ${code}`;
    paragraphs.push(`Vi seu interesse ${interest}${purposeText ? `, ${purposeText}` : ""}.`);
  } else if (rent || buy || purposeText) {
    paragraphs.push(`Vi que você procura um imóvel${rent ? " para alugar" : buy ? " para comprar" : ""}${purposeText ? `, ${purposeText}` : ""}.`);
  }
  const timing = normalize(fields.timing ?? "");
  const timingText = !fields.timing ? "" : property && /em breve/.test(timing)
    ? `Vi também que você pretende ${rent ? "alugar" : /comprar/.test(timing) || buy ? "comprar" : "encontrar seu imóvel"} em breve.`
    : property && /proximos meses/.test(timing)
      ? "Vi também que você está se planejando para os próximos meses."
      : property && /conhecendo.*opcoes/.test(timing)
        ? "Vi que você ainda está conhecendo as opções."
        : `Sobre o prazo, você comentou: ${fields.timing.replace(/[.!?]+$/, "")}.`;
  const details = [
    fields.profile && `Você indicou este perfil: ${fields.profile.replace(/[.!?]+$/, "")}.`,
    fields.rooms && `Sobre dormitórios e características: ${fields.rooms.replace(/[.!?]+$/, "")}.`,
    fields.location && `Sua preferência de localização é ${fields.location.replace(/[.!?]+$/, "")}.`,
    fields.budget && `A faixa de valor que você informou é ${fields.budget.replace(/[.!?]+$/, "")}.`,
    timingText,
  ].filter(Boolean);
  if (details.length) paragraphs.push(details.join(" "));
  // Ask for a genuinely missing detail; never repeat a completed field.
  if (property) {
    const link = `https://www.bbconsultoriaimoveis.com.br/imovel/${encodeURIComponent(code.toLowerCase())}`;
    paragraphs.push(`Separei o link para você conhecer as fotos e os detalhes${code === "BBA109" || code === "BBA137" ? " dos apartamentos" : " do imóvel"}:\n${link}`);
    const continuation = normalize(fields.continuation ?? "");
    const wantsInformation = /informa|conversar|consultor/.test(continuation);
    const wantsVisit = !wantsInformation && /visita/.test(continuation) && !/nao|antes/.test(continuation);
    paragraphs.push(wantsVisit
      ? "Vi que você gostaria de agendar uma visita. Qual dia e horário ficam melhores para você?"
      : wantsInformation
        ? "Vi que você prefere receber mais informações por aqui. Tem algum detalhe que gostaria de saber primeiro?"
        : code === "BBA137"
      ? "Gostaria que eu te enviasse mais informações e as plantas dos apartamentos para você conhecer melhor?"
      : rent
        ? "Quer que eu te passe também mais informações e as condições de locação por aqui?"
        : code === "BBA109"
          ? "Quer que eu te passe também as opções disponíveis e as condições de compra por aqui?"
          : `Gostaria de mais informações sobre o imóvel e as condições${buy || /à venda/i.test(context.propertyTitle ?? "") ? " de compra" : " disponíveis"}, ou prefere agendar uma visita?`);
  }
  else if (!details.length && !rent && !buy && !purposeText) paragraphs.push("Recebemos seu contato e gostaria de saber um pouco mais sobre o imóvel que você procura. Me conta por aqui?");
  else if (!fields.budget) paragraphs.push(rent ? "Qual faixa de aluguel você tem em mente? Assim consigo buscar opções que façam sentido para você." : "Qual faixa de valor você tem em mente? Assim consigo buscar opções que façam sentido para você.");
  else if (!fields.location && !/cidade|bairro|localizacao/.test(normalize(summary?.answers.find(item => preference(item.answer) === fields.profile)?.question ?? ""))) paragraphs.push("Tem algum bairro ou região de preferência?");
  else paragraphs.push("Posso buscar algumas opções nesse perfil e te mandar por aqui?");
  return paragraphs.join("\n\n");
}
