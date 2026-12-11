import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import { applySigningValues, attachSignatures, parseSigningModel, requiredSignatures, signingKinds, signingValues, type SigningKind } from "./model";
import { assertAvailable, newSigningToken, readLimitedJson, tokenHash } from "./security";
import { signingPdf } from "./pdf";
import { isPublicPath } from "../privacy/consent";
import type { SheetModel } from "../pdf/sheet-model";
import sharp from "sharp";

export function fixture(kind: SigningKind): SheetModel {
  const name = kind === "visita" ? "visitorName" : kind === "proposta" ? "proposerName" : "tenantName";
  return { title: "Ficha", code: "BBA023", notes: ["Ficha técnica para validação. Sem valor comercial."], sections: [
    { title: "Dados da ficha", items: [
      { kind: "text", name, label: "Nome", value: "CLIENTE DE TESTE", wide: true },
      { kind: "text", name: "terms", label: "Condições", value: "R$ 740.000,00 - recursos próprios e financiamento.", wide: true },
      { kind: "checkbox", name: "usesOwnResources", label: "Recursos próprios", value: "on", checked: true },
    ] },
    { title: "Assinaturas", items: requiredSignatures[kind].map(name => ({ kind: "signature", name, label: name === "visitorSignature" || name === "proposerSignature" || name === "tenantSignature" ? "Cliente" : "Corretor", value: "" })) },
  ] };
}

test("somente visita e propostas geram cópias; valida nome, opções, duplicidade e assinantes", () => {
  for (const kind of signingKinds) {
    const source = fixture(kind);
    const parsed = parseSigningModel(source, kind, "BBA023");
    assert.equal(parsed.sections[0].items[1].value, source.sections[0].items[1].value);
    assert.ok(parsed.sections[0].items[2].checked);
    assert.equal(parsed.sections[1].items.length, 2);
    assert.throws(() => attachSignatures(parsed, kind, {}), /precisam assinar/);
    const wrong = structuredClone(source); wrong.sections[0].items[0].value = "";
    assert.throws(() => parseSigningModel(wrong, kind, "BBA023"), /nome do cliente/);
    const dup = structuredClone(source); dup.sections[0].items.push(dup.sections[0].items[0]);
    assert.throws(() => parseSigningModel(dup, kind, "BBA023"), /duplicado/);
    const missing = structuredClone(source); missing.sections.pop();
    assert.throws(() => parseSigningModel(missing, kind, "BBA023"), /campos de assinatura/);
  }
});

test("preenchimento público aceita apenas os campos da cópia e mantém imóvel, corretor e textos fixos", () => {
  for (const kind of signingKinds) {
    const source = fixture(kind);
    const name = source.sections[0].items[0].name;
    source.sections[0].items.push(
      { kind: "info", name: "property", label: "Imóvel", value: "Dados fixos do imóvel" },
      { kind: "select", name: "agentId", label: "Corretor", value: "1", options: [{ value: "1", label: "Corretor responsável" }] },
      { kind: "radio", name: "interest", label: "Interesse", value: "", options: [{ value: "HIGH", label: "Alto" }] },
    );
    const values = { [name]: "CLIENTE TESTE CELULAR", terms: "Condição preenchida no celular", usesOwnResources: false, interest: "HIGH" };
    const filled = applySigningValues(source, kind, values);
    assert.equal(filled.sections[0].items[0].value, values[name]);
    assert.equal(filled.sections[0].items[1].value, values.terms);
    assert.equal(filled.sections[0].items[2].checked, false);
    assert.equal(filled.sections[0].items[3].value, "Dados fixos do imóvel");
    assert.equal(filled.sections[0].items[4].value, "1");
    assert.equal(source.sections[0].items[0].value, "CLIENTE DE TESTE");
    assert.equal(filled.code, source.code);
    assert.equal(signingValues(filled).agentId, undefined);
    for (const bad of [{ agentId: "2" }, { property: "Outro imóvel" }, { code: "BBC999" }, { visitorSignature: "fake" }, { unknown: "x" }]) assert.throws(() => applySigningValues(source, kind, bad), /não previsto/);
    for (const bad of [{ interest: "INVALID" }, { usesOwnResources: "true" }, { terms: "x".repeat(5001) }, { [name]: " " }]) assert.throws(() => applySigningValues(source, kind, bad));
    assert.equal(applySigningValues(source, kind, undefined).sections[0].items[0].value, "CLIENTE DE TESTE");
    source.sections[0].items[0].value = "";
    const blank = parseSigningModel(source, kind, source.code, true);
    assert.throws(() => applySigningValues(blank, kind, {}), /nome do cliente/);
    assert.equal(applySigningValues(blank, kind, values).sections[0].items[0].value, values[name]);
  }
});

test("campos indispensáveis são exigidos antes de concluir a cópia", () => {
  for (const [kind, name] of [["visita", "visitDate"], ["proposta", "offeredValue"], ["proposta-locacao", "offeredRentValue"]] as const) {
    const model = fixture(kind);
    model.sections[0].items.push({ kind: "text", name, label: "Campo indispensável", value: "" });
    assert.throws(() => applySigningValues(model, kind, {}), /Campo indispensável/);
    assert.doesNotThrow(() => applySigningValues(model, kind, { [name]: kind === "visita" ? "11/12/2026" : "R$ 100,00" }));
  }
});

test("tokens não são sequenciais; acesso expirado e revogado é rejeitado; páginas não recebem publicidade", () => {
  const a = newSigningToken(), b = newSigningToken();
  assert.equal(a.length, 43); assert.notEqual(a, b);
  assert.equal(tokenHash(a).length, 64); assert.notEqual(tokenHash(a), a);
  for (const token of [null, "", "123", "../admin", "a".repeat(500)]) assert.throws(() => tokenHash(token));
  const now = new Date("2026-12-02T15:00:00Z");
  assertAvailable({ expiresAt: new Date(now.getTime() + 1), revokedAt: null }, now);
  assert.throws(() => assertAvailable(null, now));
  assert.throws(() => assertAvailable({ expiresAt: now, revokedAt: null }, now));
  assert.throws(() => assertAvailable({ expiresAt: new Date(now.getTime() + 1), revokedAt: now }, now));
  for (const path of ["/assinar", "/assinar/", "/ASSINAR", "/assinar#secret", "/assinar/outro"]) assert.equal(isPublicPath(path), false);
  assert.equal(isPublicPath("/comprar"), true);
});

test("recusa corpo grande e formato indevido antes de processar assinaturas", async () => {
  const request = (body: string, type = "application/json") => new Request("https://example.test", { method: "POST", headers: { "Content-Type": type }, body });
  assert.deepEqual(await readLimitedJson(request('{"ok":true}')), { ok: true });
  await assert.rejects(readLimitedJson(request("{}", "text/plain")));
  await assert.rejects(readLimitedJson(request('"' + "a".repeat(100) + '"'), 20));
  await assert.rejects(readLimitedJson(request("[]")));
});

test("PDF final inclui as duas imagens e conserva os termos sem campos editáveis", async () => {
  // Synthetic test stroke; never a client's signature.
  const image = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="360" height="100"><rect width="360" height="100" fill="white"/><path d="M20 70L80 25L60 65L150 40L190 70L320 30" fill="none" stroke="black" stroke-width="3"/></svg>')).png().toBuffer();
  const png = "data:image/png;base64," + image.toString("base64");
  for (const kind of signingKinds) {
    const source = parseSigningModel(fixture(kind), kind, "BBA023");
    const model = applySigningValues(source, kind, { terms: "Condições confirmadas no celular", usesOwnResources: false });
    const signatures = Object.fromEntries(requiredSignatures[kind].map(name => [name, png]));
    const signed = attachSignatures(model, kind, signatures);
    assert.equal(model.sections[1].items[0].value, "");
    assert.equal(signed.sections[0].items[1].value, model.sections[0].items[1].value);
    const bytes = await signingPdf(signed, { id: "00000000-0000-4000-8000-000000000001", at: new Date("2026-12-02T15:00:00Z") });
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.catalog.has(PDFName.of("AcroForm")), false);
    for (const page of doc.getPages()) assert.equal(page.node.has(PDFName.of("Annots")), false);
    assert.equal(doc.getForm().getFields().length, 0);
    const resources = doc.getPages().map(page => page.node.Resources()?.lookup(PDFName.of("XObject"))?.toString() || "").join(" ");
    assert.match(resources, /Image/);
    const editable = await PDFDocument.load(await signingPdf(model));
    assert.equal(editable.getForm().getTextField("terms").getText(), "Condições confirmadas no celular");
    assert.equal(editable.getForm().getCheckBox("usesOwnResources").isChecked(), false);
    await assert.rejects(signingPdf(attachSignatures(model, kind, { ...signatures, [requiredSignatures[kind][0]]: "data:image/png;base64,YQ==" })), /inválida/);
    assert.throws(() => attachSignatures(model, kind, { ...signatures, unexpected: png }), /não prevista/);
  }
});
