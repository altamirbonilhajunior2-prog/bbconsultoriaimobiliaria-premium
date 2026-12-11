import { prisma } from "../../../lib/prisma";
import type { SheetModel } from "../../../lib/pdf/sheet-model";
import { applySigningValues, attachSignatures, parseSigningKind, SigningError } from "../../../lib/signing/model";
import type { Prisma } from "../../../generated/prisma/client";
import { assertAvailable, privateHeaders, readLimitedJson, tokenHash } from "../../../lib/signing/security";
import { signingPdf } from "../../../lib/signing/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Origem inválida." }, { status: 403, headers: privateHeaders });
    const body = await readLimitedJson(request);
    const hash = tokenHash(body.token);
    const link = await prisma.sheetSigningLink.findUnique({ where: { tokenHash: hash }, select: {
      id: true, model: true, kind: true, expiresAt: true, revokedAt: true, completedAt: true,
    } });
    assertAvailable(link);
    if (!link) throw new SigningError("Ficha indisponível.");
    const model = link.model as unknown as SheetModel;
    if (body.action === "read") return Response.json({ model, kind: link.kind, completed: !!link.completedAt, expiresAt: link.expiresAt }, { headers: privateHeaders });
    if (body.action === "complete") {
      if (body.confirmed !== true) throw new SigningError("Confirme a conferência da ficha antes de concluir.");
      if (!link.completedAt) {
        const kind = parseSigningKind(link.kind);
        const filled = applySigningValues(model, kind, body.values);
        const signed = attachSignatures(filled, kind, body.signatures);
        const at = new Date();
        const pdf = await signingPdf(signed, { id: link.id, at });
        const saved = await prisma.sheetSigningLink.updateMany({ where: {
          id: link.id, completedAt: null, revokedAt: null, expiresAt: { gt: new Date() },
        }, data: { model: filled as unknown as Prisma.InputJsonValue, signedPdf: Buffer.from(pdf), completedAt: at } });
        if (!saved.count) {
          const latest = await prisma.sheetSigningLink.findUnique({ where: { id: link.id }, select: { completedAt: true, expiresAt: true, revokedAt: true } });
          assertAvailable(latest);
          if (!latest?.completedAt) throw new SigningError("Não foi possível concluir. Tente novamente.");
        }
      }
      return Response.json({ completed: true }, { headers: privateHeaders });
    }
    if (body.action === "download") {
      const file = await prisma.sheetSigningLink.findFirst({ where: { id: link.id, revokedAt: null, expiresAt: { gt: new Date() }, completedAt: { not: null } }, select: { signedPdf: true } });
      if (!file?.signedPdf) throw new SigningError("Conclua as assinaturas antes de baixar.");
      return new Response(new Uint8Array(file.signedPdf), { headers: { ...privateHeaders, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="ficha-${link.kind}-${model.code}-assinada.pdf"` } });
    }
    throw new SigningError("Ação inválida.");
  } catch (error) {
    return Response.json({ error: error instanceof SigningError ? error.message : "Não foi possível concluir o pedido. Suas assinaturas continuam nesta tela; tente novamente." }, { status: 400, headers: privateHeaders });
  }
}
