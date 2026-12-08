"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  getAccessContext,
} from "../../../lib/admin/access";
import { prisma } from "../../../lib/prisma";
import { contactLead, ContactLeadError } from "../../../lib/clients/contact-lead";
import { parseLeadProgress, saveLeadProgress, LeadProgressError, type LeadProgressStatus } from "../../../lib/clients/lead-progress";

export async function contactPortalLeadAction(leadId: number): Promise<{ error?: string }> {
  const access = await getAccessContext();
  let saved;
  try {
    saved = await prisma.$transaction(tx => contactLead(tx, leadId, access));
  } catch (error) {
    return { error: error instanceof ContactLeadError ? error.message : "Não foi possível registrar o contato. Tente novamente." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/clientes");
  revalidatePath(`/admin/clientes/${saved.clientId}`);
  return {};
}

function statusRepresentsQualification(
  status: LeadProgressStatus,
) {
  return [
    "QUALIFICADO",
    "VISITA_AGENDADA",
    "PROPOSTA",
    "EM_NEGOCIACAO",
    "CONVERTIDO",
  ].includes(status);
}

export async function updatePortalLeadAction(_previous: { error: string }, formData: FormData): Promise<{ error: string }> {
  const access = await getAccessContext();
  let input: ReturnType<typeof parseLeadProgress>;
  let saved;
  try {
    input = parseLeadProgress(formData);
    saved = await prisma.$transaction(tx => saveLeadProgress(tx, input, access));
  } catch (error) {
    return { error: error instanceof LeadProgressError ? error.message : "Não foi possível salvar o atendimento. Seus dados continuam na tela; tente novamente." };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/clientes");
  if (saved.clientId) revalidatePath(`/admin/clientes/${saved.clientId}`);
  const params = new URLSearchParams({ salvo: String(input.leadId), resultado: saved.changed ? "salvo" : "sem-alteracoes" });
  if (input.status !== "NOVO") params.set("contatos", "historico");
  redirect(`/admin/clientes?${params}#lead-${input.leadId}`);
}

export async function convertPortalLeadToClientAction(
  leadId: number,
) {
  const access =
    await getAccessContext();

  if (
    !Number.isInteger(leadId) ||
    leadId <= 0
  ) {
    throw new Error(
      "Lead inválido.",
    );
  }

  const lead =
    await prisma.portalLead.findUnique({
      where: {
        id: leadId,
      },

      select: {
        id: true,
        name: true,
        phone: true,
        agentId: true,

        clientId: true,

        client: {
          select: {
            agentId: true,
          },
        },

        propertyId: true,
        propertyCode: true,
        propertyTitle: true,

        status: true,
        notes: true,

        createdAt: true,
        contactedAt: true,
      },
    });

  if (!lead) {
    throw new Error(
      "Lead não encontrado.",
    );
  }

  if (
    !access.isAdmin &&
    lead.agentId !==
      access.agentId
  ) {
    throw new Error(
      "Este lead n?o pertence ? sua carteira.",
    );
  }

  if (lead.clientId) {
    if (
      lead.client?.agentId === null &&
      lead.agentId
    ) {
      await prisma.client.update({
        where: {
          id:
            lead.clientId,
        },

        data: {
          agentId:
            lead.agentId,
        },
      });
    }

    revalidatePath(
      "/admin/clientes",
    );

    revalidatePath(
      `/admin/clientes/${lead.clientId}`,
    );

    return;
  }

  const existingClient =
    await prisma.client.findFirst({
      where: {
        phone:
          lead.phone,

        ...(access.isAdmin
          ? {}
          : {
              OR: [
                {
                  agentId:
                    access.agentId ??
                    -1,
                },

                {
                  agentId: null,
                },
              ],
            }),
      },

      orderBy: {
        createdAt:
          "asc",
      },

      select: {
        id: true,
        agentId: true,
      },
    });

  const clientId =
    await prisma.$transaction(
      async (tx) => {
        let resolvedClientId =
          existingClient?.id;

        if (!resolvedClientId) {
          const client =
            await tx.client.create({
              data: {
                name:
                  lead.name,

                phone:
                  lead.phone,

                agentId:
                  lead.agentId ??
                  null,
              },

              select: {
                id: true,
              },
            });

          resolvedClientId =
            client.id;
        } else if (
          existingClient &&
          existingClient.agentId === null &&
          lead.agentId
        ) {
          await tx.client.update({
            where: {
              id:
                existingClient.id,
            },

            data: {
              agentId:
                lead.agentId,
            },
          });
        }

        await tx.portalLead.update({
          where: {
            id:
              lead.id,
          },

          data: {
            clientId:
              resolvedClientId,
          },
        });

        const propertyRelation =
          lead.propertyId
            ? {
                properties: {
                  create: {
                    propertyId:
                      lead.propertyId,
                  },
                },
              }
            : {};

        await tx.commercialEvent.create({
          data: {
            clientId:
              resolvedClientId,

            agentId:
              access.agentId,

            leadId:
              lead.id,

            type:
              "NOVO_CONTATO",

            description:
              lead.propertyCode ===
              "GERAL"
                ? "Novo contato recebido para atendimento geral B&B."
                : `Novo contato interessado no imóvel ${lead.propertyCode} — ${lead.propertyTitle}.`,

            eventAt:
              lead.createdAt,

            ...propertyRelation,
          },
        });

        if (
          lead.contactedAt ||
          lead.status !== "NOVO"
        ) {
          await tx.commercialEvent.create({
            data: {
              clientId:
                resolvedClientId,

              agentId:
                access.agentId,

              leadId:
                lead.id,

              type:
                "CONTATO_REALIZADO",

              description:
                lead.status ===
                  "CONTATADO" &&
                lead.notes
                  ? lead.notes
                  : null,

              eventAt:
                lead.contactedAt ??
                lead.createdAt,

              ...propertyRelation,
            },
          });
        }

        if (
          statusRepresentsQualification(
            lead.status,
          )
        ) {
          await tx.commercialEvent.create({
            data: {
              clientId:
                resolvedClientId,

              agentId:
                access.agentId,

              leadId:
                lead.id,

              type:
                "CLIENTE_QUALIFICADO",

              description:
                lead.notes ||
                "Cliente qualificado para continuidade do atendimento comercial.",

              eventAt:
                new Date(),

              ...propertyRelation,
            },
          });
        }

        if (
          lead.status ===
          "CONVERTIDO"
        ) {
          await tx.commercialEvent.create({
            data: {
              clientId:
                resolvedClientId,

              agentId:
                access.agentId,

              leadId:
                lead.id,

              type:
                "NEGOCIO_CONCLUIDO",

              description:
                lead.notes ||
                null,

              eventAt:
                new Date(),

              ...propertyRelation,
            },
          });
        }

        if (
          lead.status ===
          "ENCERRADO"
        ) {
          await tx.commercialEvent.create({
            data: {
              clientId:
                resolvedClientId,

              agentId:
                access.agentId,

              leadId:
                lead.id,

              type:
                "PERDIDO_ENCERRADO",

              description:
                lead.notes ||
                "Atendimento encerrado.",

              eventAt:
                new Date(),

              ...propertyRelation,
            },
          });
        }

        return resolvedClientId;
      },
    );

  revalidatePath("/admin");
  revalidatePath("/admin/clientes");

  revalidatePath(
    `/admin/clientes/${clientId}`,
  );
}

export async function deletePortalLeadAction(
  leadId: number,
) {
  const access =
    await getAccessContext();

  if (!access.isAdmin) {
    throw new Error(
      "Apenas administradores podem excluir leads.",
    );
  }

  if (
    !Number.isInteger(leadId) ||
    leadId <= 0
  ) {
    throw new Error(
      "Lead inválido.",
    );
  }

  const existingLead =
    await prisma.portalLead.findUnique({
      where: {
        id:
          leadId,
      },

      select: {
        id: true,
        clientId: true,
      },
    });

  if (!existingLead) {
    revalidatePath("/admin");

    revalidatePath(
      "/admin/clientes",
    );

    return;
  }

  await prisma.portalLead.delete({
    where: {
      id:
        leadId,
    },
  });

  revalidatePath("/admin");

  revalidatePath(
    "/admin/clientes",
  );

  if (existingLead.clientId) {
    revalidatePath(
      `/admin/clientes/${existingLead.clientId}`,
    );
  }
}

export async function deleteWhatsAppLeadIntentAction(
  intentId: number,
) {
  const access =
    await getAccessContext();

  if (!access.isAdmin) {
    throw new Error(
      "Apenas administradores podem excluir registros de WhatsApp.",
    );
  }

  if (
    !Number.isInteger(intentId) ||
    intentId <= 0
  ) {
    throw new Error(
      "Registro de WhatsApp inválido.",
    );
  }

  const existingIntent =
    await prisma.whatsAppLeadIntent.findUnique({
      where: {
        id: intentId,
      },

      select: {
        id: true,
      },
    });

  if (!existingIntent) {
    revalidatePath("/admin");
    revalidatePath("/admin/clientes");

    return;
  }

  await prisma.whatsAppLeadIntent.delete({
    where: {
      id:
        intentId,
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/clientes");
}
