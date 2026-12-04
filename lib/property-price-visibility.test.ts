import assert from "node:assert/strict";
import test from "node:test";
import { propertyTypes } from "../app/data/searchOptions";
import { priceVisibilityControls, priceVisibilityUpdate, publicPriceVisibility } from "./property-price-visibility";

test("only Área Rural and Casa Padrão expose the requested controls", () => {
  for (const [type, categories] of Object.entries(propertyTypes)) {
    for (const category of categories) {
      const rural = type === "Rural" && category === "Área Rural";
      const house = type === "Casa" && category === "Padrão";
      for (const propertyType of [type, type.toUpperCase()]) {
        assert.deepEqual(priceVisibilityControls(propertyType, category), {
          condominium: rural || house, pricePerSquareMeter: rural,
        });
        assert.deepEqual(publicPriceVisibility({ propertyType, category, showCondominium: false, showPricePerSquareMeter: false }), {
          condominium: !(rural || house), pricePerSquareMeter: !rural,
        });
      }
    }
  }
});

test("existing ads remain visible by default and each rural option is independent", () => {
  const property = { propertyType: "RURAL", category: "Área Rural" };
  assert.deepEqual(publicPriceVisibility(property), { condominium: true, pricePerSquareMeter: true });
  assert.deepEqual(publicPriceVisibility({ ...property, showCondominium: false }), { condominium: false, pricePerSquareMeter: true });
  assert.deepEqual(publicPriceVisibility({ ...property, showPricePerSquareMeter: false }), { condominium: true, pricePerSquareMeter: false });
});

test("hide and restore preserve money, area and Demi-suítes; absent fields preserve choices", () => {
  const original = { price: "900000", condominium: "640", area: "5000", demiSuites: 2, showCondominium: true, showPricePerSquareMeter: true };
  const form = new FormData();
  assert.deepEqual(priceVisibilityUpdate(form, "RURAL", "Área Rural"), {});
  form.set("showCondominium", "false");
  form.set("showPricePerSquareMeter", "false");
  const hidden = { ...original, ...priceVisibilityUpdate(form, "RURAL", "Área Rural") };
  assert.deepEqual(hidden, { ...original, showCondominium: false, showPricePerSquareMeter: false });
  assert.deepEqual({ ...hidden, ...priceVisibilityUpdate(new FormData(), "RURAL", "Área Rural") }, hidden);
  assert.deepEqual(priceVisibilityUpdate(form, "CASA", "Padrão"), { showCondominium: false });
  assert.deepEqual(priceVisibilityUpdate(form, "APARTAMENTO", "Padrão"), {});
  assert.deepEqual(priceVisibilityUpdate(form, "RURAL", "Chácara"), {});
  form.set("showCondominium", "true");
  form.set("showPricePerSquareMeter", "true");
  assert.deepEqual({ ...hidden, ...priceVisibilityUpdate(form, "RURAL", "Área Rural") }, original);
  form.set("showCondominium", "invalid");
  form.delete("showPricePerSquareMeter");
  assert.deepEqual(priceVisibilityUpdate(form, "RURAL", "Área Rural"), {});
});
