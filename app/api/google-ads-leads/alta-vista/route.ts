import { handleGoogleAdsLead, saveGoogleAdsLead } from "../../../../lib/leads/google-ads";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleGoogleAdsLead(request, {
    key: process.env.GOOGLE_ADS_LEAD_WEBHOOK_KEY,
    save: async lead => {
      const { prisma } = await import("../../../../lib/prisma");
      return saveGoogleAdsLead(prisma, lead, undefined, "BBA109");
    },
  });
}
