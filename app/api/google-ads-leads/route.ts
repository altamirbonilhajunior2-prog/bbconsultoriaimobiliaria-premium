import { handleGoogleAdsLead, saveGoogleAdsLead } from "../../../lib/leads/google-ads";
import { scheduleLeadWelcome } from "../../../lib/iris-leads/jobs";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  return handleGoogleAdsLead(request, {
    key: process.env.GOOGLE_ADS_LEAD_WEBHOOK_KEY,
    save: async lead => {
      const { prisma } = await import("../../../lib/prisma");
      const saved = await saveGoogleAdsLead(prisma, lead);
      if (!lead.test) scheduleLeadWelcome(saved.id);
      return saved;
    },
  });
}
