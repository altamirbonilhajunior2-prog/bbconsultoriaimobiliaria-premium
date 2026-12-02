import { prisma } from "../../../lib/prisma";
import { handleMetaLead, metaConfig, retrieveMetaLead, saveMetaLead, verifyMetaWebhook } from "../../../lib/leads/meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export function GET(request: Request) {
  return verifyMetaWebhook(request, process.env.META_LEADS_VERIFY_TOKEN?.trim());
}
export function POST(request: Request) {
  return handleMetaLead(request, {
    config: metaConfig(process.env), enabled: process.env.META_LEADS_ENABLED === "true",
    exists: async sourcePage => !!await prisma.portalLead.findFirst({ where: { sourcePage }, select: { id: true } }),
    retrieve: retrieveMetaLead, save: lead => saveMetaLead(prisma, lead),
  });
}
