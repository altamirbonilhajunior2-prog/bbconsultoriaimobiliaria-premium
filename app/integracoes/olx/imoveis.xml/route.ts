import { OLX_SELECTION } from "../../../../lib/feeds/olx-selection";
import { serveOlxFeed } from "../../../../lib/feeds/olx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return serveOlxFeed(process.env.OLX_FEED_ENABLED !== "false", async () => {
    const { prisma } = await import("../../../../lib/prisma");
    return prisma.property.findMany({
      where: { code: { in: OLX_SELECTION.map(s => s.code) } },
      select: {
        code: true, published: true, status: true, purpose: true, propertyType: true,
        state: true, city: true, neighborhood: true, address: true, zipCode: true,
        price: true, area: true, bedrooms: true, suites: true, bathrooms: true, parking: true,
        condominium: true, showCondominium: true, iptu: true, iptuPeriod: true,
        images: { select: { id: true, url: true, isAiGenerated: true } },
      },
    });
  }, OLX_SELECTION);
}
