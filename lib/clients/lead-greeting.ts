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

function withoutFinalPunctuation(value: string) {
  return value.replace(/[.!?]+$/, "");
}

function budgetPhrase(value: string) {
  const budget = withoutFinalPunctuation(value);
  if (/^at[eé](?:\s|$)/i.test(budget)) return `com orçamento de ${budget.charAt(0).toLowerCase()}${budget.slice(1)}`;
  if (/^acima de\b/i.test(budget)) return `com orçamento ${budget.charAt(0).toLowerCase()}${budget.slice(1)}`;
  return `na faixa de ${budget.replace(/^de\s+/i, "")}`;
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
  // Belle Mont has an approved opening; the presentation is attached manually
  // by the consultant in WhatsApp, never sent automatically by this link.
  if (clean(context.propertyCode ?? "").toUpperCase() === "BBA137") {
    return [
      opening,
      "Vi seu interesse no Belle Mont, em Campos do Jordão. Separei o link para você conhecer as fotos e os detalhes dos apartamentos:\nhttps://www.bbconsultoriaimoveis.com.br/imovel/bba137",
      "Também estou te enviando a apresentação completa do empreendimento para você conhecer melhor.",
      "Quer que eu te passe mais informações sobre as condições de compra e a disponibilidade?",
    ].join("\n\n");
  }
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
  if (code === "BBA109" || code === "BBA002") {
    const campaignOpening = /\b(?:bonilha|altamir)\b/i.test(consultant)
      ? opening.replace(introduction, "Sou Bonilha, consultor da B&B Consultoria Imobiliária.")
      : opening;
    const interest = code === "BBA109" ? "no Alta Vista, no Urbanova" : "no Pátio, em São José dos Campos";
    const campaignPurpose = purposeText === "para morar" ? "para moradia" : purposeText === "para investir" ? "para investimento" : "";
    return [
      campaignOpening,
      `Vi seu interesse ${interest}${campaignPurpose ? `, ${campaignPurpose}` : ""}. Separei o link para você conhecer as fotos e os detalhes dos apartamentos:\nhttps://www.bbconsultoriaimoveis.com.br/imovel/${code.toLowerCase()}`,
      "Quer que eu te passe também as opções disponíveis e as condições de compra por aqui?",
    ].join("\n\n");
  }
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
  }
  const timing = normalize(fields.timing ?? "");
  const timingText = /^(?:quero |pretendo )?(?:comprar|alugar|comprar ou alugar) em breve[.!]?$/.test(timing)
    ? `pretende ${rent ? "alugar" : buy || /comprar/.test(timing) && !/ou alugar/.test(timing) ? "comprar" : "encontrar seu imóvel"} em breve`
    : /^(?:estou me planejando para os |nos |para os )?proximos meses[.!]?$/.test(timing)
      ? "está se planejando para os próximos meses"
      : /^(?:ainda )?estou conhecendo as opcoes[.!]?$/.test(timing)
        ? "ainda está conhecendo as opções" : "";
  const profile = withoutFinalPunctuation(fields.profile ?? "");
  const simpleTypes: Record<string, string> = {
    apartamento: "um apartamento", casa: "uma casa", terreno: "um terreno",
    cobertura: "uma cobertura", chacara: "uma chácara", sobrado: "um sobrado",
  };
  const simpleType = simpleTypes[normalize(profile)];
  const rooms = withoutFinalPunctuation(fields.rooms ?? "");
  // Structured choices can form a sentence; preserve free-text preferences as
  // supplied instead of guessing which part is a neighborhood or a feature.
  const simpleRooms = /^\d+\s*(?:ou mais\s+)?(?:dormit[oó]rios?|quartos?)(?:\s*[,;—-].*)?$/i.test(rooms);
  if (!property && (rent || buy || purposeText || profile || rooms || fields.budget || fields.location || fields.timing)) {
    let sentence = `Vi que você procura ${simpleType ?? "um imóvel"}`;
    sentence += rent ? ` para alugar${purposeText ? ` e ${purposeText.replace(/^para /, "")}` : ""}`
      : purposeText ? ` ${purposeText}` : buy ? " para comprar" : "";
    if (simpleRooms) sentence += `, com ${rooms}`;
    if (fields.budget) sentence += `, ${budgetPhrase(fields.budget)}`;
    if (timingText) sentence += `, e ${timingText}`;
    paragraphs.push(`${sentence}.`);
  }
  const details = [
    profile && (property || !simpleType) && `Você comentou que procura: ${profile}.`,
    rooms && (property || !simpleRooms) && `Sobre as características, você comentou: ${rooms}.`,
    fields.location && `Vi também sua preferência por ${withoutFinalPunctuation(fields.location)}.`,
    property && fields.budget && `Você procura opções ${budgetPhrase(fields.budget)}.`,
    property && timingText && `Vi também que você ${timingText}.`,
    fields.timing && !timingText && `Sobre quando pretende se mudar, você comentou: ${withoutFinalPunctuation(fields.timing)}.`,
  ].filter(Boolean);
  if (details.length) paragraphs.push(details.join(" "));
  if (property) {
    const link = `https://www.bbconsultoriaimoveis.com.br/imovel/${encodeURIComponent(code.toLowerCase())}`;
    paragraphs.push(`Separei o link para você conhecer as fotos e os detalhes${code === "BBA109" || code === "BBA137" ? " dos apartamentos" : " do imóvel"}:\n${link}`);
  }
  const hasLocation = Boolean(property || fields.location || /cidade|bairro|localizacao/.test(normalize(summary?.answers.find(item => preference(item.answer) === fields.profile)?.question ?? "")));
  const question = hasLocation ? "Tem algo que não pode faltar no imóvel?" : "Tem algum bairro de preferência ou algo que não pode faltar no imóvel?";
  paragraphs.push(`Me conta um pouco mais do que você procura? ${question} Assim consigo separar opções que combinem com você.`);
  const continuation = normalize(fields.continuation ?? "");
  if (property && /visita/.test(continuation) && !/informa|conversar|consultor|nao|antes/.test(continuation)) {
    paragraphs.push("Vi que você gostaria de agendar uma visita. Qual dia e horário ficam melhores para você?");
  }
  return paragraphs.join("\n\n");
}
