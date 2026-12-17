import assert from "node:assert/strict";
import test from "node:test";
import { matchesAdminPropertyFilters as matches, readPropertyFilters as filters, sortedFilterOptions } from "./property-filters";

const apartment = { code: "BBA137", title: "Apartamento duplex", development: "Belle Mont", purpose: "VENDA_E_LOCACAO", propertyType: "APARTAMENTO", category: "Duplex", status: "DISPONIVEL", published: true, highlight: false, state: "SP", city: "Campos do Jordão", neighborhood: "Capivari", propertyUse: "RESIDENCIAL", opportunityProfiles: ["MORADIA", "INVESTIMENTO"], bedrooms: 2, price: 800000, rentalPrice: 3500, area: 58, areaOptions: [58, 62], landArea: null };

test("combina filtros com a referência e normaliza localização", () => {
  assert.equal(matches(apartment, filters({ q: "BBA 137", tipo: "APARTAMENTO", cidade: "campos do jordao", dormitorios: "2", perfil: "INVESTIMENTO" })), true);
  assert.equal(matches(apartment, filters({ tipo: "CASA" })), false);
  assert.equal(matches(apartment, filters({ q: "BBA1370" })), false);
});
test("venda e locação participam de cada finalidade com o preço correto", () => {
  assert.equal(matches(apartment, filters({ finalidade: "LOCACAO", valorMax: "4000" })), true);
  assert.equal(matches(apartment, filters({ finalidade: "VENDA", valorMax: "4000" })), false);
  assert.equal(matches({ ...apartment, purpose: "VENDA" }, filters({ finalidade: "LOCACAO" })), false);
  assert.equal(matches({ ...apartment, purpose: "VENDA" }, filters({ finalidade: "VENDA_E_LOCACAO" })), false);
});
test("faixa de preço inclui limites, não trata sob consulta como zero e rejeita intervalos inválidos", () => {
  assert.equal(matches(apartment, filters({ finalidade: "VENDA", valorMin: "800000", valorMax: "800000" })), true);
  assert.equal(matches({ ...apartment, price: null }, filters({ finalidade: "VENDA", valorMax: "900000" })), false);
  assert.equal(matches(apartment, filters({ valorMin: "900000", valorMax: "800000" })), false);
  assert.equal(matches(apartment, filters({ valorMax: "abc" })), false);
});
test("metragem inclui plantas alternativas e separa construção de terreno rural", () => {
  assert.equal(matches(apartment, filters({ areaMin: "60", areaMax: "65" })), true);
  const rural = { ...apartment, propertyType: "RURAL", category: "Chácara", area: 200, areaOptions: [], landArea: 5000 };
  assert.equal(matches(rural, filters({ terrenoMin: "4000", terrenoMax: "6000" })), true);
  assert.equal(matches(rural, filters({ areaMax: "300" })), true);
  assert.equal(matches(rural, filters({ terrenoMax: "300" })), false);
});
test("cadastros não publicados e vendidos continuam pesquisáveis sem filtro", () => {
  const archived = { ...apartment, status: "VENDIDO", published: false, bedrooms: 5, highlight: true };
  assert.equal(matches(archived, filters({})), true);
  assert.equal(matches(archived, filters({ status: "VENDIDO", publicacao: "nao-publicado", dormitorios: "4+", destaque: "sim" })), true);
  assert.equal(matches(archived, filters({ publicacao: "publicado" })), false);
});
test("opções são deduplicadas e ordenadas em português; parâmetros repetidos são seguros", () => {
  assert.deepEqual(sortedFilterOptions(["Urbanova", "Água Branca", "Centro", "centro", "", null]), ["Água Branca", "centro", "Urbanova"]);
  assert.equal(filters({ tipo: ["CASA", "APARTAMENTO"] }).tipo, "CASA");
});

test("corretor considera responsável e corresponsável sem misturar outros cadastros", () => {
  const assigned = { ...apartment, captor: { id: 1, name: "Exemplo A" }, coCaptor: { id: 2, name: "Exemplo B" } };
  assert.equal(matches(assigned, filters({ corretor: "1" })), true);
  assert.equal(matches(assigned, filters({ corretor: "2" })), true);
  assert.equal(matches(assigned, filters({ corretor: "3" })), false);
  assert.equal(matches(apartment, filters({ corretor: "1" })), false);
});
test("dormitórios mínimos e filtros avançados são combinados no CRM", () => {
  const detailed = { ...apartment, parking: 2, suites: 1, bathrooms: 2, features: ["Piscina", "Mobiliado"] };
  assert.equal(matches(detailed, filters({ dormitorios: "1+", vagasMin: "2", mobilia: "mobiliado", caracteristicas: "piscina" })), true);
  assert.equal(matches(detailed, filters({ dormitorios: "3+", vagasMin: "2" })), false);
});
