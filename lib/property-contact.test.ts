import assert from "node:assert/strict";
import test from "node:test";
import { propertyContactCopy } from "./property-contact";

test("Pátio and Alta Vista invite buyers to receive plans with the correct property reference", () => {
  for (const code of ["BBA002", "BBA109"]) {
    const copy = propertyContactCopy({ code, title: "Apartamento", purpose: "VENDA" });
    assert.match(copy.button, /plantas/);
    assert.match(copy.message, /unidades disponíveis/);
    assert.ok(copy.message.includes(code));
  }
});

test("ordinary sales invite contact without promising plans and retain the property title", () => {
  const copy = propertyContactCopy({ code: "BBC004", title: "Casa Montserrat", purpose: "VENDA" });
  assert.match(copy.description, /Deixe seu contato que a B&B fala com você/);
  assert.doesNotMatch(JSON.stringify(copy), /planta/i);
  assert.match(copy.message, /Casa Montserrat/);
  assert.match(copy.message, /condições de compra/);
  assert.doesNotMatch(copy.message, /unidades disponíveis/);
});

test("rental purpose takes precedence even for a named development", () => {
  const copy = propertyContactCopy({ code: "BBA002", title: "Pátio", purpose: "LOCACAO" });
  assert.match(copy.message, /condições de locação/);
  assert.match(copy.description, /condições de locação/);
  assert.doesNotMatch(JSON.stringify(copy), /compra/);
});

test("dual purpose offers both conditions rather than assuming a purchase", () => {
  const copy = propertyContactCopy({ code: "BBA109", title: "Apartamento", purpose: "VENDA_E_LOCACAO" });
  assert.match(copy.message, /compra ou locação/);
  assert.match(copy.description, /compra ou locação/);
});

test("Belle Mont landing page works without an invented property reference", () => {
  const copy = propertyContactCopy({ title: "Belle Mont", developmentName: "Belle Mont, em Campos do Jordão", purpose: "VENDA" });
  assert.match(copy.message, /Belle Mont, em Campos do Jordão/);
  assert.match(copy.button, /plantas/);
  assert.doesNotMatch(copy.message, /undefined|Referência:/);
  const url = new URL(`https://wa.me/5512978140636?text=${encodeURIComponent(copy.message)}`);
  assert.equal(url.searchParams.get("text"), copy.message);
});
