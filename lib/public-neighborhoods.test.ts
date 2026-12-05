import test from "node:test";
import assert from "node:assert/strict";
import { publishedNeighborhoods, sortedNeighborhoods } from "./public-neighborhoods";

test("consulta somente bairros publicados da cidade/UF e reflete novas publicações sem cache", async () => {
  const rows = [
    { state: "SP", city: "Campos do Jordão", neighborhood: "Vila Porã", published: true },
    { state: "SP", city: "Campos do Jordão", neighborhood: "Bairro reservado", published: false },
    { state: "SP", city: "São Bernardo do Campo", neighborhood: "Outra cidade", published: true },
    { state: "MG", city: "Campos do Jordão", neighborhood: "Outro estado", published: true },
  ];
  const db = { property: { findMany: async (args: { where: { published: boolean; state: { equals: string; mode: string }; city: { equals: string; mode: string } }; select: unknown; distinct: unknown }) => {
    assert.deepEqual(args.select, { neighborhood: true });
    assert.deepEqual(args.distinct, ["neighborhood"]);
    assert.equal(args.where.published, true);
    assert.equal(args.where.state.mode, "insensitive");
    assert.equal(args.where.city.mode, "insensitive");
    return rows.filter(row => row.published === args.where.published && row.state === args.where.state.equals && row.city === args.where.city.equals)
      .map(row => ({ neighborhood: row.neighborhood }));
  } } } as unknown as Parameters<typeof publishedNeighborhoods>[0];
  assert.deepEqual(await publishedNeighborhoods(db, " sp ", " Campos do Jordão "), ["Vila Porã"]);
  rows.push({ state: "SP", city: "Campos do Jordão", neighborhood: "Água Santa", published: true });
  assert.deepEqual(await publishedNeighborhoods(db, "SP", "Campos do Jordão"), ["Água Santa", "Vila Porã"]);
  rows[0].published = false;
  assert.deepEqual(await publishedNeighborhoods(db, "SP", "Campos do Jordão"), ["Água Santa"]);
});

test("parâmetros incompletos não consultam o banco; ordenação preserva nomes e não altera entradas", async () => {
  const db = { property: { findMany: () => { throw new Error("Consulta inesperada"); } } } as unknown as Parameters<typeof publishedNeighborhoods>[0];
  for (const [uf, city] of [["", "Cidade"], ["SP", " "], ["São Paulo", "Cidade"], ["SP", "a".repeat(121)]]) {
    assert.deepEqual(await publishedNeighborhoods(db, uf, city), []);
  }
  const input = ["Urbanova", " Água Santa ", "Centro", "centro", "", "Bairro 10", "Bairro 2"];
  const original = [...input];
  assert.deepEqual(sortedNeighborhoods(input), ["Água Santa", "Bairro 2", "Bairro 10", "Centro", "Urbanova"]);
  assert.deepEqual(input, original);
});
