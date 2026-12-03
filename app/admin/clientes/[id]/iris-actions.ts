"use server";
import { revalidatePath } from "next/cache";
import { getAccessContext } from "../../../../lib/admin/access";
import { prisma } from "../../../../lib/prisma";
import { contactLead } from "../../../../lib/clients/contact-lead";
import { recordEvent } from "../../../../lib/iris-leads/store";

export async function assumeIrisLead(form: FormData) {
  const access = await getAccessContext();
  const id = String(form.get("sessionId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const session = await prisma.irisLeadSession.findFirst({ where: { id,
    lead: access.isAdmin ? {} : { agentId: access.agentId ?? -1 } }, select: { leadId: true } });
  if (!session) return;
  const saved = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "IrisLeadSession" WHERE id = ${id}::uuid FOR UPDATE`;
    const contacted = await contactLead(tx, session.leadId, access);
    await tx.irisLeadSession.updateMany({ where: { id, state: { not: "OPTED_OUT" } }, data: { state: "HUMAN", reason: "Corretor assumiu no CRM" } });
    await tx.irisLeadMessage.updateMany({ where: { sessionId: id, state: "PENDING" }, data: { state: "CANCELLED" } });
    await recordEvent(tx, id, "Corretor assumiu no CRM. Respostas automáticas interrompidas.");
    return contacted;
  });
  revalidatePath(`/admin/clientes/${saved.clientId}`);
  revalidatePath("/admin/clientes");
  revalidatePath("/admin");
}
