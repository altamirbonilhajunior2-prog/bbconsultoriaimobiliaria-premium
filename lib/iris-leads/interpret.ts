import OpenAI from "openai";

export type IrisInterpretedSearch = {
  purpose: string;
  propertyType: string;
  region: string;
  value: string;
  bedrooms: string;
  objective: string;
  details: string;
  timeline: string;
};

function normalizeUndefinedAnswer(
  value: string,
) {
  const normalized =
    value
      .trim()
      .toLowerCase();

  const undefinedAnswers = [
    "ainda não defini",
    "ainda nao defini",
    "ainda não define",
    "ainda nao define",
    "ainda não definiu",
    "ainda nao definiu",
    "ainda não difine",
    "ainda nao difine",
  ];

  if (
    undefinedAnswers.includes(
      normalized,
    )
  ) {
    return "Ainda não defini";
  }

  return value;
}

export async function interpretLeadMessage(
  message: string,
): Promise<IrisInterpretedSearch> {
  const apiKey =
    process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY não está configurada.",
    );
  }

  const normalizedMessage =
    message.trim();

  if (!normalizedMessage) {
    throw new Error(
      "Informe o que você procura.",
    );
  }

  const openai =
    new OpenAI({
      apiKey, timeout: 12000, maxRetries: 0,
    });

  const response =
    await openai.responses.create({
      model:
        "gpt-5.4-nano",

      max_output_tokens: 512,
      reasoning: { effort: "none" },
      input: [
        {
          role: "system",
          content:
            [
              "Você interpreta mensagens de clientes da B&B Consultoria Imobiliária.",
              "Extraia somente informações que o CLIENTE realmente informou ou que sejam claramente inferíveis da própria mensagem.",
              "Não invente dados.",
              "Não converse com o cliente.",
              "Não dê instruções.",
              "Não escreva perguntas.",
              "Não explique o que está faltando.",
              "",
              "REGRA FUNDAMENTAL PARA CAMPOS AUSENTES:",
              'Quando determinada informação não estiver presente na mensagem, retorne "" nesse campo.',
              "Nunca preencha um campo ausente com explicações, recomendações, perguntas ou comentários.",
              "",
              "CAMPO details:",
              "Use details exclusivamente para preferências ou informações adicionais realmente fornecidas pelo cliente.",
              'Se o cliente não informou preferência adicional, retorne details como "".',
              "",
              "CAMPO timeline:",
              "Use timeline para o prazo informado pelo cliente para compra, mudança, locação ou decisão.",
              'Se nenhum prazo tiver sido informado, retorne timeline como "".',
              "Use somente:",
              "Imediatamente",
              "Até 3 meses",
              "De 3 a 6 meses",
              "De 6 a 12 meses",
              "Acima de 12 meses",
              "Ainda não defini",
              "",
              "LINGUAGEM E PADRONIZAÇÃO:",
              'Quando o próprio cliente disser que ainda não decidiu determinado item, represente essa resposta como "Ainda não defini".',
              'Nunca use "Ainda não define", "Ainda não definiu", "Ainda não difine" ou variações.',
              "",
              "TIPO DE IMÓVEL:",
              "Use Casa, Apartamento, Prédio, Terreno, Comercial ou Rural.",
              "Considere Rural quando o cliente mencionar chácara, sítio, sitio, fazenda, área rural, terreno rural ou propriedade de campo.",
              "",
              "Região pode ser bairro, condomínio, cidade ou região.",
              "",
              "Para finalidade use Compra, Locação ou Investimento.",
              "Para objetivo use Moradia, Investimento, Renda ou Valorização patrimonial.",
              "",
              "IMPORTANTE SOBRE VALORES:",
              "",
              "Se a finalidade for Compra ou Investimento, use somente:",
              "Até R$ 500 mil",
              "De R$ 500 mil a R$ 1 milhão",
              "De R$ 1 milhão a R$ 2 milhões",
              "De R$ 2 milhões a R$ 3 milhões",
              "Acima de R$ 3 milhões",
              "Ainda não defini",
              "",
              "Se a finalidade for Locação, interprete como aluguel mensal:",
              "Até R$ 3 mil/mês",
              "De R$ 3 mil a R$ 5 mil/mês",
              "De R$ 5 mil a R$ 8 mil/mês",
              "De R$ 8 mil a R$ 12 mil/mês",
              "Acima de R$ 12 mil/mês",
              "Ainda não defini",
              "",
              "Exemplos:",
              "Quero alugar até 4 mil por mês -> Locação / De R$ 3 mil a R$ 5 mil/mês.",
              "Procuro aluguel de até 7 mil -> Locação / De R$ 5 mil a R$ 8 mil/mês.",
              "Quero uma casa para alugar por 15 mil -> Locação / Acima de R$ 12 mil/mês.",
              "Quero comprar até 900 mil -> Compra / De R$ 500 mil a R$ 1 milhão.",
              "Quero comprar nos próximos dois meses -> Até 3 meses.",
              "Pretendo me mudar imediatamente -> Imediatamente.",
              "Ainda não sei quando vou comprar -> Ainda não defini.",
            ].join("\n"),
        },
        {
          role: "user",
          content:
            normalizedMessage,
        },
      ],

      text: {
        format: {
          type:
            "json_schema",

          name:
            "iris_property_search",

          strict: true,

          schema: {
            type:
              "object",

            properties: {
              purpose: {
                type:
                  "string",
                enum: [
                  "",
                  "Compra",
                  "Locação",
                  "Investimento",
                ],
              },

              propertyType: {
                type:
                  "string",
                enum: [
                  "",
                  "Casa",
                  "Apartamento",
                  "Prédio",
                  "Terreno",
                  "Comercial",
                  "Rural",
                ],
              },

              region: {
                type:
                  "string",
              },

              value: {
                type:
                  "string",
                enum: [
                  "",
                  "Até R$ 500 mil",
                  "De R$ 500 mil a R$ 1 milhão",
                  "De R$ 1 milhão a R$ 2 milhões",
                  "De R$ 2 milhões a R$ 3 milhões",
                  "Acima de R$ 3 milhões",
                  "Até R$ 3 mil/mês",
                  "De R$ 3 mil a R$ 5 mil/mês",
                  "De R$ 5 mil a R$ 8 mil/mês",
                  "De R$ 8 mil a R$ 12 mil/mês",
                  "Acima de R$ 12 mil/mês",
                  "Ainda não defini",
                ],
              },

              bedrooms: {
                type:
                  "string",
                enum: [
                  "",
                  "1 dormitório",
                  "2 dormitórios",
                  "3 dormitórios",
                  "4 ou mais dormitórios",
                  "Não é relevante",
                ],
              },

              objective: {
                type:
                  "string",
                enum: [
                  "",
                  "Moradia",
                  "Investimento",
                  "Renda",
                  "Valorização patrimonial",
                  "Outro",
                ],
              },

              details: {
                type:
                  "string",
              },

              timeline: {
                type:
                  "string",
                enum: [
                  "",
                  "Imediatamente",
                  "Até 3 meses",
                  "De 3 a 6 meses",
                  "De 6 a 12 meses",
                  "Acima de 12 meses",
                  "Ainda não defini",
                ],
              },
            },

            required: [
              "purpose",
              "propertyType",
              "region",
              "value",
              "bedrooms",
              "objective",
              "details",
              "timeline",
            ],

            additionalProperties:
              false,
          },
        },
      },
    });

  const output =
    response.output_text;

  if (!output) {
    throw new Error(
      "A IA não retornou dados.",
    );
  }

  const parsed =
    JSON.parse(
      output,
    ) as IrisInterpretedSearch;

  return {
    ...parsed,

    value:
      normalizeUndefinedAnswer(
        parsed.value,
      ),

    timeline:
      normalizeUndefinedAnswer(
        parsed.timeline,
      ),
  };
}
