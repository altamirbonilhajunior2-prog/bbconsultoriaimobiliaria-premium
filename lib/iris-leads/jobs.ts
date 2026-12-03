import { after } from "next/server";
import { welcomeConfig } from "./policy";

export function scheduleLeadWelcome(leadId?: number) {
  const config = welcomeConfig(process.env);
  if (!config || process.env.IRIS_LEADS_INSTALLED !== "true") return;
  after(async () => {
    try {
      const { prisma } = await import("../prisma");
      const { enqueueWelcome } = await import("./store");
      const { drainWelcomeQueue } = await import("./send");
      if (leadId) await prisma.$transaction(tx => enqueueWelcome(tx, leadId, config));
      await drainWelcomeQueue(prisma, config);
    } catch { console.error("IRIS_LEADS_JOB_PENDING_REVIEW"); }
  });
}
