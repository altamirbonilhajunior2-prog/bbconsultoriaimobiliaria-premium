import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "../../generated/prisma/client";
import { BELLE_MONT_INTEREST, BELLE_MONT_PROPERTY_CODE } from "./belle-mont";
import { metaConfig, metaEvents, parseMetaLead, saveMetaLead } from "./meta";
import { parseGoogleAdsLead, saveGoogleAdsLead } from "./google-ads";
import { getLeadFormSummary } from "./form-summary";

const env = {
  META_LEADS_PAGE_ID: "123", META_LEADS_PAGE_TOKEN: "test-token", META_LEADS_APP_SECRET: "test-secret",
  META_LEADS_VERIFY_TOKEN: "test-verifier", META_LEADS_FORMS: JSON.stringify({ "456": {label: "Jaguary", propertyCode: "BBC062"} }),
};

test("Belle Mont is opt-in and never replaces the existing Meta form mappings", () => {
  const original = metaConfig(env)!;
  const configured = metaConfig({...env, META_BELLE_MONT_FORM_ID: "999"})!;
  assert.deepEqual(configured.forms["456"], original.forms["456"]);
  assert.equal(original.forms["999"], undefined);
  assert.equal(configured.forms["999"].interestTitle, BELLE_MONT_INTEREST);
  assert.deepEqual(metaConfig({...env, META_BELLE_MONT_FORM_ID: "456"})!.forms, original.forms);
  assert.deepEqual(metaConfig({...env, META_BELLE_MONT_FORM_ID: "invalid"})!.forms, original.forms);
  assert.equal(metaConfig({META_BELLE_MONT_FORM_ID: "999"}), null);
  const event = {object: "page", entry: [{id: "123", changes: [{field: "leadgen", value: {leadgen_id: "777", page_id: "123", form_id: "999"}}]}]};
  assert.equal(metaEvents(event, original).length, 0);
  assert.equal(metaEvents(event, configured).length, 1);
});

for (const formKey of ["META_BELLE_MONT_QUALIFIED_FORM_ID", "META_BELLE_MONT_DUPLEX_FORM_ID", "META_BELLE_MONT_INFORMATION_FORM_ID"]) {
test(`${formKey} keeps old delivery and shows both answers in the CRM summary`, () => {
  const original = metaConfig({...env, META_BELLE_MONT_FORM_ID: "999"})!;
  const config = metaConfig({...env, META_BELLE_MONT_FORM_ID: "999", [formKey]: "1000"})!;
  assert.deepEqual(config.forms["456"], original.forms["456"]);
  assert.deepEqual(config.forms["999"], original.forms["999"]);
  assert.equal(config.forms["1000"].interestTitle, BELLE_MONT_INTEREST);
  assert.deepEqual(metaConfig({...env, META_BELLE_MONT_FORM_ID: "999", [formKey]: "456"})!.forms, original.forms);
  assert.deepEqual(metaConfig({...env, META_BELLE_MONT_FORM_ID: "999", [formKey]: "invalid"})!.forms, original.forms);
  const event = {id:"778", pageId:"123", formId:"1000"};
  const events = {object:"page",entry:[{id:"123",changes:["999","1000"].map(formId=>({field:"leadgen",value:{leadgen_id:formId,page_id:"123",form_id:formId}}))}]};
  assert.equal(metaEvents(events, config).length, 2);
  const questions = ["Você busca o imóvel para moradia ou investimento?", "Qual perfil de imóvel você procura? Conte os dormitórios e as características que considera importantes."];
  const lead = parseMetaLead({id:event.id,form_id:event.formId,created_time:"2026-12-04T13:00:00Z",field_data:[
    {name:"nome_completo",values:["<test lead: dummy data for nome_completo>"]},
    {name:"telefone",values:["<test lead: dummy data for telefone>"]},
    {name:questions[0].toLowerCase().replaceAll(" ","_"),values:["Investimento"]},
    {name:questions[1].toLowerCase().replaceAll(" ","_"),values:["Studio com varanda e 1 vaga"]},
  ]},event,config.forms[event.formId]);
  assert.equal(lead.test,true);
  assert.equal(lead.interestTitle,BELLE_MONT_INTEREST);
  assert.deepEqual(getLeadFormSummary(lead.sourcePage,lead.notes)?.answers,[
    {question:questions[0],answer:"Investimento"},
    {question:questions[1].replace("Conte", "conte"),answer:"Studio com varanda e 1 vaga"},
  ]);
});
}

test("all Belle Mont form versions accept in-flight leads together", () => {
  const config = metaConfig({...env, META_BELLE_MONT_FORM_ID:"991", META_BELLE_MONT_QUALIFIED_FORM_ID:"992", META_BELLE_MONT_DUPLEX_FORM_ID:"993", META_BELLE_MONT_INFORMATION_FORM_ID:"994"})!;
  assert.equal(Object.keys(config.forms).length,5);
  for (const id of ["991", "992", "993", "994"]) {
    assert.equal(config.forms[id].interestTitle,BELLE_MONT_INTEREST);
    assert.equal(config.forms[id].propertyCode,"BBA137");
  }
  assert.equal(config.forms["456"].propertyCode,"BBC062");
});

test("Belle Mont information form preserves purpose, selected information and purchase timing", () => {
  const config = metaConfig({...env, META_BELLE_MONT_INFORMATION_FORM_ID:"994"})!;
  const event = {id:"778", pageId:"123", formId:"994"};
  const questions = [
    "Você busca o imóvel para moradia ou investimento?",
    "O que você gostaria de saber sobre os apartamentos duplex do Belle Mont?",
    "Em que momento está sua busca?",
  ];
  const answers = ["Moradia", "Valores e condições de compra", "Estou me planejando para os próximos meses"];
  const lead = parseMetaLead({id:event.id,form_id:event.formId,created_time:"2026-12-11T12:00:00Z",field_data:[
    {name:"nome_completo",values:["<test lead: dummy data for nome_completo>"]},
    {name:"telefone",values:["<test lead: dummy data for telefone>"]},
    ...questions.map((question,index)=>({name:question.toLowerCase().replaceAll(" ","_"),values:[answers[index]]})),
  ]},event,config.forms[event.formId]);
  assert.equal(lead.test,true);
  assert.equal(lead.interestTitle,BELLE_MONT_INTEREST);
  assert.deepEqual(getLeadFormSummary(lead.sourcePage,lead.notes)?.answers, questions.map((question,index)=>({
    question:question.replace("Belle Mont", "belle mont"),answer:answers[index],
  })));
});

test("both channels link BBA137, preserve answers and old contacts, and deduplicate retries", async () => {
  const rows = new Map<string, Record<string, unknown>>();
  let available = true;
  const property = {id:277,title:"Belle Mont — Apartamentos duplex de 58 e 62 m²"};
  const tx = {
    $executeRaw: async () => 1,
    portalLead: {
      findFirst: async ({where}: {where: {sourcePage: string}}) => rows.get(where.sourcePage),
      create: async ({data}: {data: Record<string,unknown>}) => { const row = {...data,id:rows.size+1}; rows.set(String(data.sourcePage),row); return row; },
    },
    property: {findUnique: async ({where}: {where:{code:string}}) => { assert.equal(where.code,"BBA137"); return available ? property : null; }},
    agent: {findMany: async () => [{id:3,portalLeads:[]}]},
  };
  const prisma = {$transaction: async (run: (tx: unknown)=>Promise<unknown>) => run(tx)} as unknown as PrismaClient;
  const payload = {lead_id:"belle-test",is_test:true,user_column_data:[{column_id:"FULL_NAME",string_value:"Teste"},{column_id:"PHONE_NUMBER",string_value:"5512999990000"},{column_id:"CUSTOM_0",column_name:"Finalidade",string_value:"Investimento"}]};
  const google = parseGoogleAdsLead(payload);
  await saveGoogleAdsLead(prisma,google,BELLE_MONT_INTEREST,BELLE_MONT_PROPERTY_CODE);
  const googleSaved = rows.get(`${google.sourcePage}/test/BBA137`)!;
  assert.equal(googleSaved.propertyTitle,property.title);
  assert.equal(googleSaved.propertyCode,"BBA137");
  assert.equal(googleSaved.propertyId,277);
  assert.equal(googleSaved.status,"ENCERRADO");
  assert.equal(googleSaved.agentId,null);
  assert.match(String(googleSaved.notes),/Finalidade: Investimento/);
  googleSaved.notes="Histórico preservado";
  assert.equal((await saveGoogleAdsLead(prisma,google,BELLE_MONT_INTEREST,BELLE_MONT_PROPERTY_CODE)).created,false);
  assert.equal(googleSaved.notes,"Histórico preservado");
  const legacy = parseGoogleAdsLead({...payload,lead_id:"existing-campaign",is_test:false});
  await saveGoogleAdsLead(prisma,legacy);
  assert.equal(rows.get(legacy.sourcePage)!.propertyTitle,"Interesse em imóveis — formulário Google Ads");
  const config = metaConfig({...env,META_BELLE_MONT_FORM_ID:"999"})!;
  const event = {id:"777",pageId:"123",formId:"999"};
  const raw = {id:"777",form_id:"999",created_time:"2026-12-03T20:00:00Z",field_data:[{name:"nome_completo",values:["<test lead: dummy data for nome_completo>"]},{name:"telefone",values:["<test lead: dummy data for telefone>"]}]};
  const meta = parseMetaLead(raw,event,config.forms["999"]);
  await saveMetaLead(prisma,meta);
  const saved=rows.get(meta.sourcePage)!;
  assert.equal(saved.propertyTitle,property.title); assert.equal(saved.propertyCode,"BBA137");
  assert.equal(saved.propertyId,277); assert.equal(saved.status,"ENCERRADO");assert.equal(saved.agentId,null);
  assert.equal((await saveMetaLead(prisma,meta)).created,false);
  assert.equal(rows.size,3);

  // A real lead delivered before this change stays exactly as it was, including its stage.
  const oldGoogle = parseGoogleAdsLead({...payload,lead_id:"old-google-belle",is_test:false});
  const oldMeta = {...meta,sourcePage:"/meta-ads/formularios/old-belle",test:false};
  const historic = {id:90,propertyCode:"GERAL",propertyTitle:BELLE_MONT_INTEREST,status:"CONTATADO",notes:"Visita combinada",agentId:3};
  rows.set(oldGoogle.sourcePage,{...historic}); rows.set(oldMeta.sourcePage,{...historic,id:91});
  available = false; // Existing contacts must be returned before any property lookup.
  assert.equal((await saveGoogleAdsLead(prisma,oldGoogle,BELLE_MONT_INTEREST,BELLE_MONT_PROPERTY_CODE)).created,false);
  assert.equal((await saveMetaLead(prisma,oldMeta)).created,false);
  assert.deepEqual(rows.get(oldGoogle.sourcePage),historic);
  assert.deepEqual(rows.get(oldMeta.sourcePage),{...historic,id:91});
  await assert.rejects(saveGoogleAdsLead(prisma,parseGoogleAdsLead({...payload,lead_id:"missing-property"}),BELLE_MONT_INTEREST,BELLE_MONT_PROPERTY_CODE),/Mapped property unavailable/);
  await assert.rejects(saveMetaLead(prisma,{...meta,sourcePage:"/meta-ads/formularios/missing-property"}),/Mapped property unavailable/);
  assert.equal(rows.size,5);
});
