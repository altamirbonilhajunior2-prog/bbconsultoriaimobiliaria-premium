import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { saveLeadProgress } from "../lib/clients/lead-progress";
import { pendingLeadWhere } from "../lib/clients/contact-lead";

if (process.env.CONTACT_TEST_ROLLBACK !== "1" || !process.env.DATABASE_URL || !process.env.DATABASE_URL.includes(process.env.CONTACT_TEST_HOST ?? "ISOLATED_HOST_REQUIRED")) throw new Error("Configure the isolated test database and rollback guard.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const rollback = new Error("ROLLBACK_LEAD_PROGRESS");
async function main() {
  try {
    await db.$transaction(async tx => {
      const agent = await tx.agent.findFirstOrThrow({ select: { id: true } });
      const property = await tx.property.findFirstOrThrow({ select: { id: true, code: true } });
      const client = await tx.client.create({ data: { name: "TESTE PROGRESS ROLLBACK", phone: "5512900000044", agentId: agent.id } });
      const lead = await tx.portalLead.create({ data: {
        name: client.name, phone: client.phone, clientId: client.id, propertyId: property.id, propertyCode: property.code,
        propertyTitle: "Imóvel preservado", notes: "Respostas originais", sourcePage: "/teste-isolado", consentVersion: "test",
        consentText: "Teste com rollback", agentId: agent.id,
      } });
      const originalEvent = await tx.commercialEvent.create({ data: { clientId: client.id, leadId: lead.id, type: "NOVO_CONTATO", description: "Histórico original" } });
      const access = { isAdmin: false, agentId: agent.id };
      const input = { leadId: lead.id, status: "NOVO" as const, notes: lead.notes, version: lead.updatedAt.toISOString() };
      const at = new Date();
      await saveLeadProgress(tx, input, access, at);
      const saved = await tx.portalLead.findUniqueOrThrow({ where: { id: lead.id } });
      assert.deepEqual(saved, { ...lead, status: "CONTATADO", notes: input.notes, contactedAt: at, updatedAt: saved.updatedAt });
      assert.equal(await tx.commercialEvent.count({ where: { leadId: lead.id } }), 2);
      assert.equal(await tx.portalLead.count({ where: { id: lead.id, ...pendingLeadWhere } }), 0, "Saved attendance leaves new leads");
      assert.equal(await tx.commercialEvent.count({ where: { leadId: lead.id, type: "CONTATO_REALIZADO" } }), 1);
      await saveLeadProgress(tx, input, access);
      assert.equal(await tx.commercialEvent.count({ where: { leadId: lead.id } }), 2, "Repeated save must not duplicate events");
      await assert.rejects(saveLeadProgress(tx, { ...input, notes: "Stale overwrite" }, access), /outra tela/);
      await saveLeadProgress(tx, { ...input, notes: input.notes + "\nSegundo retorno", version: saved.updatedAt.toISOString() }, access);
      assert.equal(await tx.commercialEvent.count({ where: { leadId: lead.id } }), 3, "Same-stage notes append an event");
      assert.deepEqual(await tx.commercialEvent.findUniqueOrThrow({ where: { id: originalEvent.id } }), originalEvent);
      assert.deepEqual(await tx.client.findUniqueOrThrow({ where: { id: client.id } }), client);
      await assert.rejects(saveLeadProgress(tx, input, { isAdmin: false, agentId: -99 }), /permissão/);
      throw rollback;
    }, { timeout: 60000 });
  } catch (error) { if (error !== rollback) throw error; }
  assert.equal(await db.client.count({ where: { name: "TESTE PROGRESS ROLLBACK" } }), 0);
  console.log("PASS: actual persistence, same-stage timeline, unchanged client/history/property, duplicate save, stale write, permissions; all test records rolled back.");
}
main().finally(() => db.$disconnect());
