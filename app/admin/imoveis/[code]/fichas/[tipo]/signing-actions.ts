"use server";

import { getAccessContext } from "../../../../../../lib/admin/access";
import { prisma } from "../../../../../../lib/prisma";
import { parseSigningKind, parseSigningModel, SigningError } from "../../../../../../lib/signing/model";
import { LINK_LIFETIME, newSigningToken, tokenHash } from "../../../../../../lib/signing/security";
import { signingPdf } from "../../../../../../lib/signing/pdf";
import type { Prisma } from "../../../../../../generated/prisma/client";

export async function createSigningLink(propertyCode: string, kindValue: string, rawModel: unknown) {
  const access = await getAccessContext();
  try {
    const kind = parseSigningKind(kindValue);
    const property = await prisma.property.findUnique({ where: { code: propertyCode.toUpperCase() }, select: { code: true } });
    if (!property) throw new SigningError("Imóvel não encontrado.");
    const model = parseSigningModel(rawModel, kind, property.code, true);
    await signingPdf(model); // Fail before sharing if content cannot be faithfully rendered.
    const token = newSigningToken();
    const expiresAt = new Date(Date.now() + LINK_LIFETIME);
    const link = await prisma.sheetSigningLink.create({ data: {
      tokenHash: tokenHash(token), propertyCode: property.code, kind,
      createdBy: access.isAdmin ? "ADMIN" : `AGENT:${access.agentId}`,
      model: model as unknown as Prisma.InputJsonValue, expiresAt,
    }, select: { id: true } });
    return { id: link.id, token, expiresAt: expiresAt.toISOString() };
  } catch (error) { return { error: error instanceof SigningError ? error.message : "Não foi possível preparar a ficha. Confira os dados e tente novamente." }; }
}

export async function listSigningLinks(propertyCode: string, kind: string) {
  const access = await getAccessContext();
  return prisma.sheetSigningLink.findMany({
    where: { propertyCode: propertyCode.toUpperCase(), kind, ...(access.isAdmin ? {} : { createdBy: `AGENT:${access.agentId}` }) },
    orderBy: { createdAt: "desc" }, take: 10,
    select: { id: true, createdAt: true, completedAt: true, expiresAt: true, revokedAt: true },
  });
}

export async function revokeSigningLink(id: string) {
  const access = await getAccessContext();
  await prisma.sheetSigningLink.updateMany({
    where: { id, ...(access.isAdmin ? {} : { createdBy: `AGENT:${access.agentId}` }) }, data: { revokedAt: new Date() },
  });
}
