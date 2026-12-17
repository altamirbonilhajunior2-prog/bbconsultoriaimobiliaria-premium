import assert from "node:assert/strict";
import test from "node:test";
import { matchesAdvancedFilters as matches, readAdvancedFilters as filters, advancedFilterError, clearBuildingFilters, hasAdvancedFilters } from "./property-advanced-filters";

const property = { propertyType: "APARTAMENTO", area: 58, areaOptions: [58, 62], landArea: null, parking: 2, suites: 1, bathrooms: 2, features: ["Mobiliado", "Varanda gourmet", "Piscina no condomínio", "Elevador"], opportunityProfiles: ["MORADIA"] };
test("área inclui uma planta dentro de ambos os limites, sem misturar plantas", () => {
  assert.equal(matches(property, filters({ areaMin: "60", areaMax: "62" })), true);
  assert.equal(matches(property, filters({ areaMin: "59", areaMax: "61" })), false);
  assert.equal(matches(property, filters({ areaMin: "62", areaMax: "58" })), false);
  assert.equal(matches({ ...property, area: null, areaOptions: [] }, filters({ areaMax: "100" })), false);
});
test("área construída e terreno são independentes, com conversão de hectares", () => {
  const rural = { ...property, propertyType: "RURAL", area: 200, areaOptions: [], landArea: 13600 };
  assert.equal(matches(rural, filters({ areaMax: "250", terrenoMin: "1,36", terrenoMax: "1.36", unidadeTerreno: "ha" })), true);
  assert.equal(matches(rural, filters({ terrenoMax: "1", unidadeTerreno: "ha" })), false);
  assert.equal(matches(rural, filters({ areaMin: "10000" })), false);
  assert.equal(matches(property, filters({ terrenoMax: "1000" })), false);
});
test("vagas suítes e banheiros usam mínimos combinados", () => {
  assert.equal(matches(property, filters({ vagasMin: "2", suitesMin: "1", banheirosMin: "2" })), true);
  assert.equal(matches(property, filters({ vagasMin: "3" })), false);
  assert.equal(matches(property, filters({ suitesMin: "2" })), false);
  assert.equal(matches(property, filters({ banheirosMin: "3" })), false);
  assert.equal(matches({ ...property, parking: undefined }, filters({ vagasMin: "1" })), false);
});
test("características exigem todas as selecionadas e não contam negações ou previsões", () => {
  assert.equal(matches(property, filters({ caracteristicas: ["piscina", "varanda", "elevador"] })), true);
  assert.equal(matches(property, filters({ caracteristicas: "piscina,academia" })), false);
  for (const feature of ["Sem piscina", "Não possui piscina", "Possibilidade de piscina", "Piscina prevista", "Infraestrutura para piscina"]) assert.equal(matches({ ...property, features: [feature] }, filters({ caracteristicas: "piscina" })), false);
  assert.equal(matches(property, filters({ caracteristicas: "inexistente" })), false);
});
test("mobília desconhecida não é sem mobília e planejados não são mobiliado", () => {
  assert.equal(matches(property, filters({ mobilia: "mobiliado" })), true);
  assert.equal(matches({ ...property, features: [] }, filters({ mobilia: "sem" })), false);
  assert.equal(matches({ ...property, features: ["Sem mobília"] }, filters({ mobilia: "sem" })), true);
  assert.equal(matches({ ...property, features: ["Armários planejados"] }, filters({ mobilia: "mobiliado" })), false);
  assert.equal(matches({ ...property, features: ["Armários planejados"] }, filters({ mobilia: "planejados" })), true);
  assert.equal(matches({ ...property, features: ["Semi-mobiliado"] }, filters({ mobilia: "mobiliado" })), false);
});
test("condição não presume imóvel pronto quando falta a informação", () => {
  assert.equal(matches(property, filters({ condicao: "pronto" })), false);
  assert.equal(matches({ ...property, tag: "Pronto para morar" }, filters({ condicao: "pronto" })), true);
  assert.equal(matches({ ...property, tag: "Em construção" }, filters({ condicao: "construcao" })), true);
  assert.equal(matches({ ...property, opportunityProfiles: ["LANCAMENTO"] }, filters({ condicao: "lancamento" })), true);
});
test("faixas inválidas retornam aviso e filtro de terreno limpa campos de construção", () => {
  for (const params of [{ areaMin: "-1" }, { areaMin: "abc" }, { terrenoMin: "100", terrenoMax: "50" }, { vagasMin: "2abc" }, { unidadeTerreno: "invalid" }]) assert.ok(advancedFilterError(filters(params)));
  const cleaned = clearBuildingFilters(filters({ areaMin: "100", terrenoMin: "1000", suitesMin: "2", mobilia: "mobiliado" }));
  assert.equal(cleaned.terrenoMin, "1000");
  assert.equal(cleaned.areaMin, "");
  assert.equal(cleaned.suitesMin, "");
  assert.equal(hasAdvancedFilters(filters({ unidadeTerreno: "ha" })), false);
  assert.equal(hasAdvancedFilters(cleaned), true);
});
