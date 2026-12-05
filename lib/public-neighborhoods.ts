import type { PrismaClient } from "../generated/prisma/client";

export function sortedNeighborhoods(names: readonly string[]) {
  const unique = new Map<string, string>();
  for (const name of names) {
    const trimmed = name.trim();
    const key = trimmed.toLocaleLowerCase("pt-BR");
    if (trimmed && !unique.has(key)) unique.set(key, trimmed);
  }
  return [...unique.values()].sort((a, b) =>
    a.localeCompare(b, "pt-BR", { sensitivity: "base", numeric: true }),
  );
}

export async function publishedNeighborhoods(
  db: Pick<PrismaClient, "property">,
  state: string,
  city: string,
) {
  const uf = state.trim().toUpperCase();
  const cityName = city.trim();
  if (!/^[A-Z]{2}$/.test(uf) || !cityName || cityName.length > 120) return [];

  const properties = await db.property.findMany({
    where: {
      published: true,
      state: { equals: uf, mode: "insensitive" },
      city: { equals: cityName, mode: "insensitive" },
    },
    select: { neighborhood: true },
    distinct: ["neighborhood"],
  });
  return sortedNeighborhoods(properties.map(property => property.neighborhood));
}
