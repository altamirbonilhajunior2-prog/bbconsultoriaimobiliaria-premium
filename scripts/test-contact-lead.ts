import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { contactLead, pendingLeadWhere } from "../lib/clients/contact-lead";

if (process.env.CONTACT_TEST_ROLLBACK !== "1" || !process.env.DATABASE_URL || !process.env.DATABASE_URL.includes(process.env.CONTACT_TEST_HOST ?? "ISOLATED_HOST_REQUIRED")) {
  throw new Error("Configure the isolated test database and CONTACT_TEST_ROLLBACK=1.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const rollback = new Error("ROLLBACK_CONTACT_TEST");
async function main() {
  try {
    await db.$transaction(async tx => {
      const agent = await tx.agent.findFirstOrThrow({ select: { id: true } });
      const property = await tx.property.findFirstOrThrow({ select: { id: true, code: true } });
      const client = await tx.client.create({ data: { name: "TESTE CONTACT ROLLBACK", phone: "(12) 90000-0044", agentId: agent.id } });
      const base = { name: client.name, phone: "5512900000044", propertyId: property.id, propertyCode: property.code,
        propertyTitle: "Interesse preservado", notes: "Observação original", sourcePage: "/teste-isolado", consentVersion: "test", consentText: "Teste com rollback", agentId: agent.id };
      const lead = await tx.portalLead.create({ data: base });
      const other = await tx.portalLead.create({ data: { ...base, phone: "5512900000099" } });
      const before = new Date("2026-12-01T12:00:00Z");
      const at = new Date("2026-12-03T14:00:00Z");
      const saved = await contactLead(tx, lead.id, { isAdmin: false, agentId: agent.id }, at);
      assert.equal(saved.clientId, client.id, "Formatted phone reuses existing client");
      assert.equal(await tx.portalLead.count({ where: { ...pendingLeadWhere, id: lead.id } }), 0);
      const updated = await tx.portalLead.findUniqueOrThrow({ where: { id: lead.id } });
      assert.deepEqual(updated, { ...lead, clientId: client.id, status: "CONTATADO", contactedAt: at, updatedAt: updated.updatedAt });
      const events = await tx.commercialEvent.findMany({ where: { leadId: lead.id }, include: { properties: true }, orderBy: { id: "asc" } });
      assert.deepEqual(events.map(e => e.type), ["NOVO_CONTATO", "CONTATO_REALIZADO"]);
      assert.equal(events[0].eventAt.toISOString(), lead.createdAt.toISOString());
      assert.ok(events.every(e => e.clientId === client.id && e.properties[0].propertyId === property.id));
      await contactLead(tx, lead.id, { isAdmin: true, agentId: null }, new Date(at.getTime() + 1000));
      assert.equal(await tx.commercialEvent.count({ where: { leadId: lead.id } }), 2);
      assert.deepEqual(await tx.portalLead.findUniqueOrThrow({ where: { id: other.id } }), other);
      await assert.rejects(contactLead(tx, lead.id, { isAdmin: false, agentId: null }), /autorizado/);
      await assert.rejects(contactLead(tx, lead.id, { isAdmin: false, agentId: -99 }), /permissão/);
      await assert.rejects(contactLead(tx, -1, { isAdmin: true, agentId: null }), /inválido/);
      for (const status of ["QUALIFICADO", "PROPOSTA", "CONVERTIDO", "ENCERRADO"] as const) {
        const advanced = await tx.portalLead.create({ data: { ...base, clientId: client.id, status, contactedAt: before } });
        await contactLead(tx, advanced.id, { isAdmin: true, agentId: null }, at);
        assert.deepEqual(await tx.portalLead.findUniqueOrThrow({ where: { id: advanced.id } }), advanced, "Never regress advanced stages");
      }
      const fresh = await contactLead(tx, other.id, { isAdmin: true, agentId: null }, at);
      assert.notEqual(fresh.clientId, client.id);
      assert.equal((await tx.client.findUniqueOrThrow({ where: { id: fresh.clientId } })).phone, other.phone);
      const newer = await tx.portalLead.create({ data: { ...base, clientId: client.id } });
      assert.equal(await tx.portalLead.count({ where: { ...pendingLeadWhere, id: newer.id } }), 1, "A later inquiry remains pending");
      await tx.client.create({ data: { name: "TESTE CONTACT AMBIGUOUS", phone: "5512900000044", agentId: agent.id } });
      const ambiguous = await tx.portalLead.create({ data: base });
      await assert.rejects(contactLead(tx, ambiguous.id, { isAdmin: true, agentId: null }), /mais de um cliente/);
      assert.deepEqual(await tx.portalLead.findUniqueOrThrow({ where: { id: ambiguous.id } }), ambiguous);
      throw rollback;
    }, { timeout: 60000 });
  } catch (error) { if (error !== rollback) throw error; }
  assert.equal(await db.client.count({ where: { name: { startsWith: "TESTE CONTACT" } } }), 0);
  console.log("PASS: existing/new clients, formatted phone, pending list, property/history/notes, permissions, duplicate click, advanced stages and ambiguous matches; fixtures rolled back.");
}
main().finally(() => db.$disconnect());
