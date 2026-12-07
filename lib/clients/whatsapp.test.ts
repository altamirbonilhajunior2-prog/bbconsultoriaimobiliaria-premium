import assert from "node:assert/strict";
import test from "node:test";
import { clientWhatsAppUrl } from "./whatsapp";

test("WhatsApp greeting preserves the client's name and handles formatted phone numbers", () => {
  for (const phone of ["(12) 99999-1234", "+55 (12) 99999-1234", "5512999991234"]) {
    const url = new URL(clientWhatsAppUrl("Maria & José", phone)!);
    assert.equal(url.origin, "https://wa.me");
    assert.equal(url.pathname, "/5512999991234");
    assert.equal(url.searchParams.get("text"), "Olá, Maria & José. Sou da B&B Consultoria Imobiliária. Recebemos seu interesse em nosso atendimento imobiliário. Como podemos ajudar?");
    assert.equal([...url.searchParams.keys()].length, 1);
  }
  // A Brazilian area code of 55 is not the country code when the number is local.
  assert.equal(new URL(clientWhatsAppUrl("Ana", "(55) 99999-1234")!).pathname, "/5555999991234");
  assert.equal(clientWhatsAppUrl("Ana", ""), null);
  assert.equal(clientWhatsAppUrl("Ana", "123"), null);
});
