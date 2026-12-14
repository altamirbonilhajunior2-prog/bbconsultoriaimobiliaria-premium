import { handleOlxLead, saveOlxLead } from "../../../lib/leads/olx";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleOlxLead(request, {
    key: process.env.OLX_LEADS_SECRET_KEY,
    save: async lead => {
      const { prisma } = await import("../../../lib/prisma");
      return saveOlxLead(prisma, lead);
    },
  });
}
