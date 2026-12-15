"use server";

import { parseAreaOptions, InvalidAreaOptions } from "../../../../lib/property-area-options";
import { parseIptuPeriod, InvalidIptuPeriod } from "../../../../lib/property-iptu";
import { priceVisibilityUpdate } from "../../../../lib/property-price-visibility";
import { missingNewPropertyFields as missingRequiredFields, missingPropertyMessage } from "../../../../lib/new-property-required-fields";

import { parsePropertyUse } from "../../../../lib/property-use";

import { revalidatePath } from "next/cache";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";
import { getAccessContext } from "../../../../lib/admin/access";
import { confirmedNeighborhoodLocation } from "../../../../lib/location/confirmed-neighborhood";
import {
  DevelopmentSelectionError,
  validatePropertyDevelopment,
} from "../../../../lib/location/validate-development";

export type PropertyEditState = {
  success: boolean;
  message: string;
};

function getText(formData: FormData, field: string) {
  return String(formData.get(field) ?? "").trim();
}

function getOptionalText(
  formData: FormData,
  field: string,
) {
  const value = getText(formData, field);
  return value || null;
}

function getOptionalInteger(
  formData: FormData,
  field: string,
) {
  const raw = getText(formData, field);

  if (!raw) {
    return null;
  }

  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) ? parsed : null;
}

function parseDecimal(value: string) {
  const raw = value.trim();

  if (!raw) {
    return null;
  }

  let normalized = raw
    .replace(/[^\d,.-]/g, "")
    .trim();

  if (!normalized) {
    return null;
  }

  if (normalized.includes(",")) {
    normalized = normalized
      .replace(/\./g, "")
      .replace(",", ".");
  } else {
    const brazilianThousandsPattern =
      /^-?\d{1,3}(\.\d{3})+$/;

    if (brazilianThousandsPattern.test(normalized)) {
      normalized = normalized.replace(/\./g, "");
    }
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseInteger(value: string) {
  const raw = value.trim();

  if (!raw) {
    return 0;
  }

  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function createSlug(code: string, title: string) {
  return `${code}-${title}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 220);
}

function mapPurpose(value: string) {
  switch (value) {
    case "Venda":
      return "VENDA" as const;
    case "Locação":
      return "LOCACAO" as const;
    case "Venda e locação":
      return "VENDA_E_LOCACAO" as const;
    default:
      return null;
  }
}

function mapPropertyType(value: string) {
  switch (value) {
    case "Casa":
      return "CASA" as const;
    case "Apartamento":
      return "APARTAMENTO" as const;
    case "Prédio":
      return "PREDIO" as const;
    case "Pousada":
      return "POUSADA" as const;
    case "Hotel":
      return "HOTEL" as const;
    case "Terreno":
      return "TERRENO" as const;
    case "Comercial":
      return "COMERCIAL" as const;
    case "Rural":
      return "RURAL" as const;
    default:
      return null;
  }
}

function mapStatus(value: string) {
  switch (value) {
    case "Disponível":
      return "DISPONIVEL" as const;
    case "Reservado":
      return "RESERVADO" as const;
    case "Vendido":
      return "VENDIDO" as const;
    case "Alugado":
      return "ALUGADO" as const;
    case "Em análise":
      return "EM_ANALISE" as const;
    default:
      return null;
  }
}

function mapOpportunityProfile(value: string) {
  switch (value) {
    case "Moradia":
      return "MORADIA" as const;
    case "Investimento":
      return "INVESTIMENTO" as const;
    case "Renda":
      return "RENDA" as const;
    case "Valorização":
      return "VALORIZACAO" as const;
    case "Lançamento":
      return "LANCAMENTO" as const;
    default:
      return null;
  }
}

export async function updatePropertyAction(
  _previousState: PropertyEditState,
  formData: FormData,
): Promise<PropertyEditState> {
  const session = await auth();

  if (!session?.user) {
    return {
      success: false,
      message: "Sessão expirada. Faça login novamente.",
    };
  }

  const demiSuitesText = getText(formData, "demiSuites");
  const demiSuites = demiSuitesText === "" ? 0 : Number(demiSuitesText);
  if (!Number.isInteger(demiSuites) || demiSuites < 0 || demiSuites > 2147483647) {
    return { success: false, message: "Informe uma quantidade inteira e não negativa de demi-suítes." };
  }

  const access = await getAccessContext();

  const originalCode = getText(
    formData,
    "originalCode",
  ).toUpperCase();

  if (!originalCode) {
    return {
      success: false,
      message: "Não foi possível identificar o imóvel.",
    };
  }

  const existingProperty =
    await prisma.property.findUnique({
      where: {
        code: originalCode,
      },
      select: {
        id: true,
        ownerId: true,
        captorId: true,
        coCaptorId: true,

        // Dados originais usados para preservar
        // o condomínio de imóveis já cadastrados.
        state: true,
        city: true,
        neighborhood: true,
        development: true,
      },
    });

  if (!existingProperty) {
    return {
      success: false,
      message:
        "O imóvel não foi encontrado no banco de dados.",
    };
  }

  const requestedCaptorId = getOptionalInteger(
    formData,
    "captorId",
  );

  const requestedCoCaptorId = getOptionalInteger(
    formData,
    "coCaptorId",
  );

  let captorId: number | null =
    existingProperty.captorId;

  let coCaptorId: number | null =
    existingProperty.coCaptorId;

  if (access.isAdmin) {
    captorId = requestedCaptorId;
    coCaptorId = requestedCoCaptorId;
  } else {
    const canEditProperty =
      access.agentId !== null &&
      (
        existingProperty.captorId === access.agentId ||
        existingProperty.coCaptorId === access.agentId
      );

    if (!canEditProperty) {
      return {
        success: false,
        message:
          "Você não tem permissão para alterar este imóvel.",
      };
    }

    captorId = existingProperty.captorId;
    coCaptorId = existingProperty.coCaptorId;
  }

  const missingFields = missingRequiredFields(formData, access.isAdmin);
  if (missingFields.length > 0) {
    return { success: false, message: missingPropertyMessage(missingFields) };
  }

  if (!captorId) {
    return {
      success: false,
      message:
        "Selecione o angariador principal do imóvel.",
    };
  }

  if (
    coCaptorId !== null &&
    coCaptorId === captorId
  ) {
    return {
      success: false,
      message:
        "O co-angariador deve ser diferente do angariador principal.",
    };
  }

  const agentIds = [
    captorId,
    ...(coCaptorId !== null ? [coCaptorId] : []),
  ];

  const agents = await prisma.agent.findMany({
    where: {
      id: {
        in: agentIds,
      },
      active: true,
    },
    select: {
      id: true,
    },
  });

  const validAgentIds = new Set(
    agents.map((agent) => agent.id),
  );

  if (!validAgentIds.has(captorId)) {
    return {
      success: false,
      message:
        "O angariador principal selecionado não está disponível.",
    };
  }

  if (
    coCaptorId !== null &&
    !validAgentIds.has(coCaptorId)
  ) {
    return {
      success: false,
      message:
        "O co-angariador selecionado não está disponível.",
    };
  }

  const title = getText(formData, "title");

  const ownerId = getOptionalInteger(
    formData,
    "ownerId",
  );

  if (!ownerId) {
    return {
      success: false,
      message: "Selecione o proprietário do imóvel.",
    };
  }

  const allowedOwner = await prisma.owner.findFirst({
    where: {
      id: ownerId,
      ...(access.isAdmin
        ? {}
        : ownerId === existingProperty.ownerId
          ? {}
          : {
              capturedById: access.agentId ?? -1,
            }),
    },
    select: {
      id: true,
    },
  });

  if (!allowedOwner) {
    return {
      success: false,
      message:
        "Proprietário não encontrado ou acesso não autorizado.",
    };
  }

  const validatedOwnerId = allowedOwner.id;

  const neighborhood = getText(
    formData,
    "neighborhood",
  );

  let propertyUse: ReturnType<typeof parsePropertyUse>;
  try {
    propertyUse = parsePropertyUse(formData.get("propertyUse"));
  } catch {
    return { success: false, message: "Selecione um uso válido: Residencial, Comercial ou Misto." };
  }

  const category = getText(formData, "category");

  const purpose = mapPurpose(
    getText(formData, "purpose"),
  );

  const propertyType = mapPropertyType(
    getText(formData, "propertyType"),
  );

  const status = mapStatus(
    getText(formData, "status"),
  );

  if (title.length > 200) {
    return {
      success: false,
      message:
        "O título deve ter no máximo 200 caracteres.",
    };
  }

  if (!purpose || !propertyType || !status) {
    return {
      success: false,
      message: "Finalidade, tipo ou status inválido.",
    };
  }

  const internalNotes = getOptionalText(
    formData,
    "internalNotes",
  );

  const latitude = parseDecimal(
    getText(formData, "latitude"),
  );

  const longitude = parseDecimal(
    getText(formData, "longitude"),
  );

  const mapEnabled =
    formData.get("mapEnabled") === "on";

  const requestedMapRadius =
    getOptionalInteger(formData, "mapRadiusMeters") ??
    700;

  const mapRadiusMeters = Math.min(
    Math.max(requestedMapRadius, 300),
    2000,
  );

  if (
    latitude !== null &&
    (latitude < -90 || latitude > 90)
  ) {
    return {
      success: false,
      message: "A latitude informada é inválida.",
    };
  }

  if (
    longitude !== null &&
    (longitude < -180 || longitude > 180)
  ) {
    return {
      success: false,
      message: "A longitude informada é inválida.",
    };
  }

  const state =
    getText(formData, "state") || "SP";

  const address = getOptionalText(
    formData,
    "address",
  );

  const zipCode = getOptionalText(
    formData,
    "zipCode",
  );

  const zipCodeDigits = zipCode
    ? zipCode.replace(/\D/g, "")
    : "";

  if (!address && !zipCode) {
    return {
      success: false,
      message: "Informe o endereço ou o CEP do imóvel.",
    };
  }

  if (zipCode && zipCodeDigits.length !== 8) {
    return {
      success: false,
      message: "Informe um CEP válido com 8 dígitos.",
    };
  }

  if (state.length > 2) {
    return {
      success: false,
      message:
        "Utilize a sigla do estado com 2 caracteres. Ex.: SP.",
    };
  }

  const opportunityProfiles = formData
    .getAll("opportunityProfile")
    .map((value) =>
      mapOpportunityProfile(String(value)),
    )
    .filter(
      (
        value,
      ): value is NonNullable<
        ReturnType<typeof mapOpportunityProfile>
      > => value !== null,
    );

  const features = getText(formData, "features")
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

  const normalizedCode =
    originalCode === "BBC0001"
      ? "BBC001"
      : originalCode;

  if (normalizedCode !== originalCode) {
    const codeAlreadyExists =
      await prisma.property.findUnique({
        where: {
          code: normalizedCode,
        },
        select: {
          id: true,
        },
      });

    if (codeAlreadyExists) {
      return {
        success: false,
        message:
          `Não foi possível padronizar o código para ${normalizedCode}, pois ele já existe no banco de dados.`,
      };
    }
  }

  try {
    const city =
      getText(formData, "city") ||
      "São José dos Campos";

    const confirmedLocation =
      confirmedNeighborhoodLocation(
        formData,
        {
          state,
          city,
          neighborhood,
        },
      );

    await prisma.$transaction(async (tx) => {
      // Valida o condomínio dentro da transação,
      // antes de modificar o cadastro do imóvel.
      const validatedDevelopment =
        await validatePropertyDevelopment({
          requestedName: getOptionalText(
            formData,
            "development",
          ),

          state,
          city,
          neighborhood,

          // Mantém compatibilidade com cadastros antigos,
          // desde que condomínio e localização não mudem.
          previous: {
            name: existingProperty.development,
            state: existingProperty.state,
            city: existingProperty.city,
            neighborhood: existingProperty.neighborhood,
          },

          lookup: ({
            state: lookupState,
            normalizedName,
          }) =>
            tx.development.findMany({
              where: {
                state: lookupState,
                normalizedName,
              },
              select: {
                name: true,
                active: true,
                state: true,
                city: true,
                neighborhood: true,
              },
            }),
        });

      if (confirmedLocation) {
        await tx.neighborhoodMapLocation.upsert({
          where: {
            state_city_normalizedName: {
              state: confirmedLocation.state,
              city: confirmedLocation.city,
              normalizedName:
                confirmedLocation.normalizedName,
            },
          },
          update: {
            ...confirmedLocation,
            active: true,
            verifiedAt: new Date(),
          },
          create: {
            ...confirmedLocation,
            aliases: [],
            active: true,
            verifiedAt: new Date(),
          },
        });
      }

      await tx.property.update({
        where: {
          code: originalCode,
        },
        data: {
          code: normalizedCode,
          title,

          slug: createSlug(
            normalizedCode,
            title,
          ),

          purpose,
          opportunityProfiles,
          propertyType,
          propertyUse,
          category,
          status,

          highlight:
            formData.get("highlight") === "on",

          internalNotes,

          tag: getOptionalText(
            formData,
            "tag",
          ),

          state: state.toUpperCase(),
          city,
          neighborhood,

          ownerId: validatedOwnerId,

          captorId,
          coCaptorId,

          // Usa exclusivamente o nome validado.
          development: validatedDevelopment,

          location: getOptionalText(
            formData,
            "location",
          ),

          address,
          zipCode,
          latitude,
          longitude,

          googleMapsUrl: getOptionalText(
            formData,
            "googleMapsUrl",
          ),

          mapEnabled,
          mapRadiusMeters,

          price: parseDecimal(
            getText(formData, "price"),
          ),
          priceStartingFrom: formData.get("priceStartingFrom") === "true",
            ...priceVisibilityUpdate(formData, propertyType, category),

          rentalPrice: parseDecimal(
            getText(formData, "rentalPrice"),
          ),

          condominium: parseDecimal(
            getText(formData, "condominium"),
          ),

          iptuPeriod: parseIptuPeriod(formData.get("iptuPeriod")),
          iptu: parseDecimal(
            getText(formData, "iptu"),
          ),

          areaOptions: parseAreaOptions(formData.get("areaOptions")),
          area: parseDecimal(
            getText(formData, "area"),
          ),

          landArea: parseDecimal(
            getText(formData, "landArea"),
          ),

          bedrooms: parseInteger(
            getText(formData, "bedrooms"),
          ),

          suites: parseInteger(
            getText(formData, "suites"),
          ),
            demiSuites,

          bathrooms: parseInteger(
            getText(formData, "bathrooms"),
          ),

          parking: parseInteger(
            getText(formData, "parking"),
          ),

          description: getOptionalText(
            formData,
            "description",
          ),

          features,

          video: getOptionalText(
            formData,
            "video",
          ),

          virtualTour: getOptionalText(
            formData,
            "virtualTour",
          ),

          brochure: getOptionalText(
            formData,
            "brochure",
          ),

          seoTitle: getOptionalText(
            formData,
            "seoTitle",
          ),

          seoDescription: getOptionalText(
            formData,
            "seoDescription",
          ),

          seoImage: getOptionalText(
            formData,
            "seoImage",
          ),
        },
      });
    });

    revalidatePath("/admin");
    revalidatePath("/admin/imoveis");

    revalidatePath(
      `/admin/imoveis/${originalCode}`,
    );

    revalidatePath(
      `/admin/imoveis/${normalizedCode}`,
    );

    revalidatePath(
      `/imovel/${originalCode.toLowerCase()}`,
    );

    revalidatePath(
      `/imovel/${normalizedCode.toLowerCase()}`,
    );

    revalidatePath("/");
    revalidatePath("/comprar");
    revalidatePath("/alugar");
    revalidatePath("/lancamentos");

    return {
      success: true,
      message:
        normalizedCode !== originalCode
          ? `Imóvel ${originalCode} atualizado e código padronizado para ${normalizedCode}.`
          : `Imóvel ${originalCode} atualizado com sucesso no banco de dados.`,
    };
  } catch (error) {
    if (error instanceof DevelopmentSelectionError || error instanceof InvalidIptuPeriod || error instanceof InvalidAreaOptions) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error(
      "Erro ao atualizar imóvel:",
      error,
    );

    return {
      success: false,
      message:
        "Não foi possível atualizar o imóvel. Verifique os dados e tente novamente.",
    };
  }
}
