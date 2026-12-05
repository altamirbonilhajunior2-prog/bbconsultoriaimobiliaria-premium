import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { publishedNeighborhoods } from "../../../lib/public-neighborhoods";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const names = await publishedNeighborhoods(
    prisma,
    params.get("estado") ?? "",
    params.get("cidade") ?? "",
  );
  return NextResponse.json(names, { headers: { "Cache-Control": "no-store" } });
}
