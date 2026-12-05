import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";

export async function GET(request: Request) {
  if (!(await auth())?.user) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const state = (params.get("state") ?? "").trim().toUpperCase();
  const city = (params.get("city") ?? "").trim();
  if (!/^[A-Z]{2}$/.test(state) || !city || city.length > 120) {
    return NextResponse.json([], { headers: { "Cache-Control": "private, no-store" } });
  }

  const where = { state, city: { equals: city, mode: "insensitive" as const } };
  const [properties, locations] = await Promise.all([
    prisma.property.findMany({ where, select: { neighborhood: true }, distinct: ["neighborhood"] }),
    prisma.neighborhoodMapLocation.findMany({ where: { ...where, active: true }, select: { displayName: true } }),
  ]);
  const names = [...new Set([
    ...properties.map(item => item.neighborhood),
    ...locations.map(item => item.displayName),
  ].map(name => name.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true }));

  return NextResponse.json(names, { headers: { "Cache-Control": "private, no-store" } });
}
