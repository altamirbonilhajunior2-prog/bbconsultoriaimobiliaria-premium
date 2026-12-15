import { handleGoogleAdsLead, saveGoogleAdsLead } from "../../../../lib/leads/google-ads";
import { BELLE_MONT_INTEREST, BELLE_MONT_PROPERTY_CODE } from "../../../../lib/leads/belle-mont";

export const runtime = "nodejs";

// A dedicated callback leaves the existing campaigns' callback unchanged.
export async function POST(request: Request) {
  return handleGoogleAdsLead(request, {
    key: process.env.GOOGLE_ADS_LEAD_WEBHOOK_KEY,
    save: async lead => {
      const { prisma } = await import("../../../../lib/prisma");
      return saveGoogleAdsLead(prisma, lead, BELLE_MONT_INTEREST, BELLE_MONT_PROPERTY_CODE);
    },
  });
}
