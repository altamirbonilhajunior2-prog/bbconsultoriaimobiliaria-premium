// Run only against an isolated database. All fixtures and deletes are rolled back.
import assert from "node:assert/strict";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { deleteClientPermanently } from "../lib/clients/permanent-deletion";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !process.env.CLIENT_DELETE_TEST_HOST || new URL(connectionString).hostname !== process.env.CLIENT_DELETE_TEST_HOST) throw new Error("Set the exact isolated CLIENT_DELETE_TEST_HOST before running.");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const rollback = new Error("ROLLBACK_TEST_ONLY");
  let verified = false;
  try {
    await db.$transaction(async tx => {
      const property = await tx.property.create({ data: { code: `QA${Date.now()}`, title: "Teste isolado", purpose: "VENDA", propertyType: "CASA", category: "Padrão", neighborhood: "Teste", published: false } });
      async function fixture(name: string) {
        const client = await tx.client.create({ data: { name, phone: "TESTE", status: "INATIVO" } });
        const rel = { clientId: client.id, propertyId: property.id };
        const lead = await tx.portalLead.create({ data: { ...rel, name, phone: "TESTE", propertyCode: property.code, propertyTitle: property.title, sourcePage: "/qa-isolado", consentVersion: "teste", consentText: "Fictício" } });
        const event = await tx.commercialEvent.create({ data: { clientId: client.id, leadId: lead.id, type: "CONTATO_REALIZADO", description: "Anotação original", properties: { create: { propertyId: property.id } } } });
        const visit = await tx.propertyVisit.create({ data: { ...rel, visitorName: name, visitDate: new Date(), visitorSignature: "assinatura-teste" } });
        const proposal = await tx.propertyProposal.create({ data: { ...rel, proposerName: name, offeredValue: 100, proposerSignature: "assinatura-teste" } });
        const rental = await tx.propertyRentalProposal.create({ data: { ...rel, tenantName: name, offeredRentValue: 100 } });
        const iris = await tx.irisConversation.create({ data: { ...rel, channel: "PORTAL", messages: { create: { author: "SISTEMA", direction: "INTERNA", text: "Fictício, não enviar" } } } });
        return { client, lead, event, visit, proposal, rental, iris };
      }
      for (const status of ["ATIVO", "INATIVO", "CONVERTIDO"] as const) {
      const target = await fixture("TESTE EXCLUSÃO " + status);
      target.client = await tx.client.update({ where: { id: target.client.id }, data: { status } });
      const other = await fixture("TESTE PRESERVAR");
      const input = { clientId: target.client.id, version: target.client.updatedAt.toISOString() };
      // A mid-operation failure must roll back even the already deleted records.
      await tx.$executeRawUnsafe("SAVEPOINT deletion_failure");
      const failingTx = new Proxy(tx, { get(object, key) { if (key === "propertyProposal") return { deleteMany: async () => { throw new Error("simulated failure"); } }; return Reflect.get(object, key); } });
      await assert.rejects(deleteClientPermanently(failingTx, input, true), /simulated failure/);
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT deletion_failure");
      assert.ok(await tx.commercialEvent.findUnique({ where: { id: target.event.id } }));
      assert.ok(await tx.propertyVisit.findUnique({ where: { id: target.visit.id } }));
      await deleteClientPermanently(tx, input, true);
      assert.equal(await tx.client.findUnique({ where: { id: target.client.id } }), null);
      for (const table of ["PortalLead", "CommercialEvent", "PropertyVisit", "PropertyProposal", "PropertyRentalProposal", "IrisConversation"]) {
        const counts = await tx.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "${table}" WHERE "clientId"=$1`, target.client.id);
        assert.equal(Number(counts[0].n), 0, table);
        const kept = await tx.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "${table}" WHERE "clientId"=$1`, other.client.id);
        assert.equal(Number(kept[0].n), 1, table);
      }
      assert.equal(await tx.irisMessage.count({ where: { conversationId: target.iris.id } }), 0);
      assert.equal(await tx.commercialEventProperty.count({ where: { commercialEventId: target.event.id } }), 0);
      assert.deepEqual(await tx.client.findUnique({ where: { id: other.client.id } }), other.client);
      assert.deepEqual(await tx.propertyVisit.findUnique({ where: { id: other.visit.id } }), other.visit);
      assert.deepEqual(await tx.propertyProposal.findUnique({ where: { id: other.proposal.id } }), other.proposal);
      assert.deepEqual(await tx.property.findUnique({ where: { id: property.id } }), property);
      await assert.rejects(deleteClientPermanently(tx, input, true), /não encontrado/);
      }
      verified = true;
      throw rollback;
    }, { timeout: 60000 });
  } catch (error) { if (error !== rollback) throw error; }
  finally { await db.$disconnect(); }
  assert.ok(verified);
  console.log("PASS: exclusive scope, six related record types, cascades, repeat protection and rollback; no committed test data.");
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Test failed"); process.exitCode = 1; });
