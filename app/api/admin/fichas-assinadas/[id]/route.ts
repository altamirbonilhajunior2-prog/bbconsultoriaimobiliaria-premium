import { getAccessContext } from "../../../../../lib/admin/access";
import { prisma } from "../../../../../lib/prisma";
import { privateHeaders } from "../../../../../lib/signing/security";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getAccessContext();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404, headers: privateHeaders });
  const link = await prisma.sheetSigningLink.findFirst({ where: { id, ...(access.isAdmin ? {} : { createdBy: `AGENT:${access.agentId}` }) }, select: { signedPdf: true, kind: true, propertyCode: true } });
  if (!link?.signedPdf) return new Response(null, { status: 404, headers: privateHeaders });
  return new Response(new Uint8Array(link.signedPdf), { headers: { ...privateHeaders, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="ficha-${link.kind}-${link.propertyCode}-assinada.pdf"` } });
}
