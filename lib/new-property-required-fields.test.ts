import test from "node:test";
import assert from "node:assert/strict";
import { missingNewPropertyFields, missingPropertyMessage } from "./new-property-required-fields";

function minimumForm() {
  const data = new FormData();
  for (const [key, value] of Object.entries({ title: "Casa", ownerId: "1", captorId: "2", purpose: "Venda", propertyType: "Casa", category: "Padrão", status: "Disponível", state: "SP", city: "São José dos Campos", neighborhood: "Urbanova", address: "Rua Exemplo, 1" })) data.set(key, value);
  return data;
}

test("cadastro mínimo não exige dados opcionais nem modifica valores", () => {
  const data = minimumForm();
  data.set("demiSuites", "0");
  const before = Array.from(data.entries());
  assert.deepEqual(missingNewPropertyFields(data, true), []);
  assert.deepEqual(Array.from(data.entries()), before);
});

test("aviso lista somente campos faltantes e ignora espaços", () => {
  const data = minimumForm();
  data.set("title", "  ");
  data.delete("neighborhood");
  const missing = missingNewPropertyFields(data, true);
  assert.deepEqual(missing.map(field => field.name), ["title", "neighborhood"]);
  assert.equal(missingPropertyMessage(missing), "Preencha apenas os campos obrigatórios que faltam: Título do imóvel; Bairro.");
  data.set("title", "Casa preenchida");
  assert.deepEqual(missingNewPropertyFields(data, true).map(field => field.name), ["neighborhood"]);
});

test("endereço e CEP são alternativas, não duas exigências", () => {
  const data = minimumForm();
  data.delete("address");
  assert.deepEqual(missingNewPropertyFields(data, true).map(field => field.name), ["address"]);
  data.set("zipCode", "12244-000");
  assert.deepEqual(missingNewPropertyFields(data, true), []);
});

test("corretor identificado pela sessão não precisa selecionar a si mesmo", () => {
  const data = minimumForm();
  data.delete("captorId");
  assert.deepEqual(missingNewPropertyFields(data, false), []);
  assert.deepEqual(missingNewPropertyFields(data, true).map(field => field.name), ["captorId"]);
});

test("rural, terreno e comercial não exigem dormitórios, preço ou condomínio", () => {
  for (const [type, category] of [["Rural", "Chácara"], ["Terreno", "Padrão"], ["Comercial", "Sala"]]) {
    const data = minimumForm();
    data.set("propertyType", type);
    data.set("category", category);
    assert.deepEqual(missingNewPropertyFields(data, true), []);
  }
});

test("localização e classificação vazias são apontadas individualmente", () => {
  const data = minimumForm();
  for (const name of ["state", "city", "category"]) data.delete(name);
  assert.deepEqual(missingNewPropertyFields(data, true).map(field => field.name), ["category", "state", "city"]);
});
