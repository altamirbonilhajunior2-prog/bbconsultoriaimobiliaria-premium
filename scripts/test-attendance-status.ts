import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { insertAttendance, parseAttendance } from "../lib/clients/attendance";

// Run only against an isolated database. Every fixture and write is rolled back.
if (process.env.ATTENDANCE_TEST_ROLLBACK !== "1" || !process.env.DATABASE_URL) {
  throw new Error("Configure the isolated database and ATTENDANCE_TEST_ROLLBACK=1.");
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const rollback = new Error("ROLLBACK_ATTENDANCE_TEST");

async function main() {
  try {
    await db.$transaction(async tx => {
      const at = new Date("2026-12-02T15:00:00Z");
      const before = new Date(at.getTime() - 3600000);
      const after = new Date(at.getTime() + 3600000);
      const agent = await tx.agent.findFirst({ select: { id: true } });
      const properties = await tx.property.findMany({ take: 2, select: { id: true, code: true } });
      assert.ok(agent && properties.length === 2, "Fixtures need an agent and two properties");
      const client = await tx.client.create({ data: { name: "TESTE ATENDIMENTO ROLLBACK", phone: "00000000000", agentId: agent.id } });
      const other = await tx.client.create({ data: { name: "OUTRO TESTE ROLLBACK", phone: "00000000001" } });
      const base = { clientId: client.id, agentId: agent.id, name: client.name, phone: client.phone,
        propertyCode: "GERAL", propertyTitle: "Teste", sourcePage: "/teste-atendimento", consentVersion: "test",
        consentText: "Fixture isolated rollback", createdAt: before };
      const fresh = await tx.portalLead.create({ data: base });
      const advanced = await tx.portalLead.create({ data: { ...base, status: "QUALIFICADO", contactedAt: before } });
      const closed = await tx.portalLead.create({ data: { ...base, status: "ENCERRADO" } });
      const future = await tx.portalLead.create({ data: { ...base, createdAt: after } });
      const otherClient = await tx.portalLead.create({ data: { ...base, clientId: other.id } });
      const otherAgent = await tx.portalLead.create({ data: { ...base, agentId: null } });
      const otherProperty = await tx.portalLead.create({ data: { ...base, propertyId: properties[1].id, propertyCode: properties[1].code } });
      const form = new FormData();
      form.set("kind", "Conversa"); form.set("description", "Teste de regressão"); form.set("propertyCode", properties[0].code);
      const input = parseAttendance(form, at);
      const saved = await insertAttendance(tx, client.id, input, { isAdmin: false, agentId: agent.id });
      const updated = await tx.portalLead.findUniqueOrThrow({ where: { id: fresh.id } });
      assert.equal(updated.status, "CONTATADO");
      assert.equal(updated.contactedAt?.toISOString(), at.toISOString());
      assert.equal(await tx.portalLead.count({ where: { id: fresh.id, status: "NOVO" } }), 0, "Handled lead leaves dashboard query");
      const event = await tx.commercialEvent.findUniqueOrThrow({ where: { id: saved.id }, include: { properties: true } });
      assert.equal(event.leadId, fresh.id);
      assert.equal(event.properties[0].propertyId, properties[0].id);
      assert.equal(event.description, input.description);
      for (const original of [advanced, closed, future, otherClient, otherAgent, otherProperty]) {
        assert.deepEqual(await tx.portalLead.findUniqueOrThrow({ where: { id: original.id } }), original);
      }
      await insertAttendance(tx, client.id, input, { isAdmin: false, agentId: agent.id });
      assert.deepEqual(await tx.portalLead.findUniqueOrThrow({ where: { id: fresh.id } }), updated, "Repeat contact preserves first contact date and stage");
      await assert.rejects(insertAttendance(tx, other.id, input, { isAdmin: false, agentId: agent.id }), /permissão/);
      // General attendance also handles existing linked inquiries; later inquiries stay new.
      form.delete("propertyCode");
      await insertAttendance(tx, client.id, parseAttendance(form, at), { isAdmin: true, agentId: null });
      assert.equal((await tx.portalLead.findUniqueOrThrow({ where: { id: otherProperty.id } })).status, "CONTATADO");
      assert.equal((await tx.portalLead.findUniqueOrThrow({ where: { id: future.id } })).status, "NOVO");
      throw rollback;
    }, { timeout: 30000 });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  assert.equal(await db.client.count({ where: { name: { in: ["TESTE ATENDIMENTO ROLLBACK", "OUTRO TESTE ROLLBACK"] } } }), 0);
  console.log("PASS: lead leaves dashboard; timeline linked; dates, stages, permissions, client/property scope preserved; all fixtures rolled back.");
}
main().finally(() => db.$disconnect());
