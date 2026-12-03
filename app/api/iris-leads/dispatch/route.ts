import { createHash, timingSafeEqual } from "node:crypto";
import { prisma } from "../../../../lib/prisma";
import { welcomeConfig } from "../../../../lib/iris-leads/policy";
import { recoverNewLeads } from "../../../../lib/iris-leads/store";
import { drainWelcomeQueue } from "../../../../lib/iris-leads/send";

export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET, supplied = request.headers.get("authorization") || "";
  if (!secret || !timingSafeEqual(createHash("sha256").update(supplied).digest(), createHash("sha256").update(`Bearer ${secret}`).digest())) {
    return new Response(null, { status: 401 });
  }
  const config = welcomeConfig(process.env);
  if (!config || process.env.IRIS_LEADS_INSTALLED !== "true") return Response.json({ enabled: false });
  await recoverNewLeads(prisma, config);
  await drainWelcomeQueue(prisma, config);
  return Response.json({ processed: true });
}
