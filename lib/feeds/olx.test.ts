import test from "node:test";
import assert from "node:assert/strict";
import { buildOlxFeed, serveOlxFeed, type OlxProperty } from "./olx";
import { OLX_SELECTION } from "./olx-selection";

const data = (): OlxProperty[] => OLX_SELECTION.map((s, i) => ({
  code:s.code, published:true, status:"DISPONIVEL", purpose:"VENDA", propertyType:"APARTAMENTO",
  state:"SP", city:"São José dos Campos", neighborhood:"Bairro & Cidade", address:s.postalFallback?.street || "Rua teste, 1, apto 999",
  zipCode:"12240-180", price:475000 + i, area:62, bedrooms:2, suites:1, bathrooms:2, parking:1,
  condominium:450, showCondominium:true, iptu:1200, iptuPeriod:null,
  images:s.photoIds.map(id => ({ id, url:`https://example.com/${id}.jpg?a=1&b=2`, isAiGenerated:false })),
}));
test("exactly five approved listings, 35 ordered photos, 5 covers and one highlight", () => {
  const xml = buildOlxFeed(data(), OLX_SELECTION);
  assert.equal((xml.match(/<Listing>/g)||[]).length,5);
  assert.equal((xml.match(/medium="image"/g)||[]).length,35);
  assert.equal((xml.match(/primary="true"/g)||[]).length,5);
  assert.equal((xml.match(/<PublicationType>PREMIUM/g)||[]).length,1);
  assert.ok(xml.includes('B&amp;B'));
  assert.ok(xml.includes('Bairro &amp; Cidade'));
  assert.ok(xml.includes('a=1&amp;b=2'));
  assert.ok(!xml.includes('apto 999'));
  assert.ok(!xml.includes('<Address>'));
  assert.ok(!xml.includes('<YearlyTax'));
});
test("unapproved, unpublished, sold, reserved and rental-only listings cannot enter", () => {
  const p = data(); p[0].published=false; p[1].status="VENDIDO";p[2].status="RESERVADO";p[3].purpose="LOCACAO";
  p.push({...p[4],code:"SECRET999"});
  const xml = buildOlxFeed(p, OLX_SELECTION);
  assert.equal((xml.match(/<Listing>/g)||[]).length,1);
  assert.ok(!xml.includes("SECRET999"));
});
test("prices follow the current record and optional fees honor the visibility flag", () => {
  const p = data(); p[0].price="499990.00"; p[0].showCondominium=false; p[0].iptuPeriod="MENSAL"; p[0].iptu=100;
  const first=buildOlxFeed(p, OLX_SELECTION).split('</Listing>')[0];
  assert.ok(first.includes('<ListPrice currency="BRL">499990</ListPrice>'));
  assert.ok(!first.includes('PropertyAdministrationFee'));
  assert.ok(first.includes('<YearlyTax currency="BRL">1200</YearlyTax>'));
});
test("fallback CEP applies only to its verified street; unknown location fails closed", () => {
  const p=data(); const i=OLX_SELECTION.findIndex(s=>s.postalFallback);p[i].zipCode=null;
  assert.doesNotThrow(()=>buildOlxFeed(p,OLX_SELECTION));
  p[i].address="Outra rua";
  assert.throws(()=>buildOlxFeed(p,OLX_SELECTION),/CEP/);
});
test("missing selected photo, AI replacement, or invalid numeric values cannot generate a partial feed", () => {
  const p=data();p[0].images.shift();assert.throws(()=>buildOlxFeed(p,OLX_SELECTION),/foto/);
  const q=data();q[0].images[0].isAiGenerated=true;assert.throws(()=>buildOlxFeed(q,OLX_SELECTION),/foto/);
  const r=data();r[0].price=null;assert.throws(()=>buildOlxFeed(r,OLX_SELECTION),/inválido/);
});
test("feed is disabled without explicit activation and does not read the database", async () => {
  let read=false;
  const response=await serveOlxFeed(false,async()=>{read=true;return data();},OLX_SELECTION);
  assert.equal(response.status,503);assert.equal(read,false);
});
test("enabled feed returns XML; database or validation failures return 503 instead of empty success", async () => {
  const ok=await serveOlxFeed(true,async()=>data(),OLX_SELECTION);
  assert.equal(ok.status,200);assert.match(ok.headers.get("Content-Type")!,/application\/xml/);
  const failed=await serveOlxFeed(true,async()=>{throw new Error('database');},OLX_SELECTION);
  assert.equal(failed.status,503);
  const p=data();p[0].area=NaN;
  assert.equal((await serveOlxFeed(true,async()=>p,OLX_SELECTION)).status,503);
});
