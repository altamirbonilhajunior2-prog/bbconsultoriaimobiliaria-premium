import assert from "node:assert/strict";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { enqueueWelcome } from "../lib/iris-leads/store";
import { drainWelcomeQueue } from "../lib/iris-leads/send";
import { routeLeadWebhook } from "../lib/iris-leads/inbound";
import { welcomeConfig } from "../lib/iris-leads/policy";
import { PORTAL_LEAD_CONSENT_TEXT, PORTAL_LEAD_CONSENT_VERSION } from "../lib/leads/consent";

if (process.env.CONTACT_TEST_ROLLBACK !== "1" || !process.env.DATABASE_URL || !process.env.DATABASE_URL.includes(process.env.CONTACT_TEST_HOST || "ISOLATED_HOST_REQUIRED")) throw new Error("Isolated test database required");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const rollback = new Error("ROLLBACK_IRIS_TEST");
const config = welcomeConfig({ IRIS_LEADS_ENABLED: "true", IRIS_LEADS_STARTED_AT: new Date(Date.now() - 60000).toISOString(), IRIS_LEADS_PHONE_NUMBER_ID: "123456", IRIS_LEADS_TEMPLATE: "test_template" })!;
const interpretation = async () => ({ purpose: "Compra", propertyType: "Apartamento", region: "Vila Ema", value: "Até R$ 500 mil", bedrooms: "1 dormitório", objective: "Moradia", details: "", timeline: "Até 3 meses" });

async function main() {
  const before = await db.$queryRaw`SELECT count(*)::int AS count, md5(string_agg(id::text || ':' || "demiSuites"::text, ',' ORDER BY id)) AS hash FROM "Property"`;
  try {
    await db.$transaction(async tx => {
      // Reuse the outer rollback transaction for nested application transactions.
      const scoped = new Proxy(tx, { get(target, key) { if (key === "$transaction") return (fn: (t: typeof tx) => unknown) => fn(tx); return Reflect.get(target, key); } }) as unknown as PrismaClient;
      const seed = async (suffix: string, change: Record<string, unknown> = {}) => tx.portalLead.create({ data: {
        name: "Pessoa sintética Íris", phone: `551290000${suffix}`, propertyCode: "GERAL", propertyTitle: "Interesse de teste",
        sourcePage: "/contato", consentVersion: PORTAL_LEAD_CONSENT_VERSION, consentText: PORTAL_LEAD_CONSENT_TEXT, ...change } });
      const lead = await seed("0031");
      const id = await enqueueWelcome(tx, lead.id, config);
      assert.ok(id);
      assert.equal(await enqueueWelcome(tx, lead.id, config), null, "No repeat welcome");
      const duplicate = await seed("0031");
      assert.equal(await enqueueWelcome(tx, duplicate.id, config), null, "Same phone across forms never duplicates");
      assert.equal((await tx.portalLead.findUniqueOrThrow({ where: { id: lead.id } })).status, "NOVO");
      assert.equal((await tx.portalLead.findUniqueOrThrow({ where: { id: lead.id } })).contactedAt, null);
      const jaguary = await seed("0032", { propertyCode: "BBC062" });
      assert.equal(await enqueueWelcome(tx, jaguary.id, config), null);
      const legacy = await seed("0033");
      await tx.irisConversation.create({ data: { channel: "WHATSAPP", externalContactId: legacy.phone } });
      assert.equal(await enqueueWelcome(tx, legacy.id, config), null);
      let sends = 0;
      const sender = async () => `wamid.synthetic.${++sends}`;
      await drainWelcomeQueue(scoped, config, sender);
      await drainWelcomeQueue(scoped, config, sender);
      assert.equal(sends, 1);
      const payload = (from: string, messageId: string, text: string) => ({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: {
        metadata: { phone_number_id: config.phoneNumberId }, messages: [{ id: messageId, from, type: "text", text: { body: text }, timestamp: String(Math.floor(Date.now() / 1000)) }] } }] }] });
      const original = payload(legacy.phone, "legacy-1", "Olá Jaguary");
      assert.deepEqual(await routeLeadWebhook(scoped, original, config, interpretation), original, "Jaguary payload untouched");
      const inbound = payload(lead.phone, "new-1", "Quero comprar");
      const routed = await routeLeadWebhook(scoped, inbound, config, interpretation);
      assert.equal(routed.entry[0].changes[0].value.messages.length, 0, "Owned message cannot also reach legacy");
      await routeLeadWebhook(scoped, inbound, config, interpretation);
      assert.equal(await tx.irisLeadMessage.count({ where: { sessionId: id, kind: "REPLY" } }), 1);
      await drainWelcomeQueue(scoped, config, sender);
      assert.equal(sends, 2);
      await routeLeadWebhook(scoped, payload(lead.phone, "new-2", "SAIR"), config, interpretation);
      assert.equal((await tx.irisLeadSession.findUniqueOrThrow({ where: { id } })).state, "OPTED_OUT");
      await routeLeadWebhook(scoped, payload(lead.phone, "new-3", "Olá"), config, interpretation);
      await drainWelcomeQueue(scoped, config, sender);
      assert.equal(sends, 2, "No send after opt-out");
      const paused = await routeLeadWebhook(scoped, payload(lead.phone, "new-4", "Olá"), null, interpretation);
      assert.equal(paused.entry[0].changes[0].value.messages.length, 0, "Disabled new flow still owns its conversations");
      const failing = await seed("0034");
      const failId = await enqueueWelcome(tx, failing.id, config);
      let failedSends = 0;
      const failingSender = async () => { failedSends++; throw new Error("Ambiguous network timeout"); };
      await drainWelcomeQueue(scoped, config, failingSender);
      await drainWelcomeQueue(scoped, config, failingSender);
      assert.equal(failedSends, 1, "Unknown delivery never repeats automatically");
      assert.equal((await tx.irisLeadMessage.findFirstOrThrow({ where: { sessionId: failId! } })).state, "UNKNOWN");
      const statuses = { entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: config.phoneNumberId }, statuses: [{ id: "confirmed-1", status: "delivered", biz_opaque_callback_data: (await tx.irisLeadMessage.findFirstOrThrow({ where: { sessionId: failId! } })).id }] } }] }] };
      await routeLeadWebhook(scoped, statuses, config, interpretation);
      assert.equal((await tx.irisLeadMessage.findFirstOrThrow({ where: { sessionId: failId! } })).state, "DELIVERED");
      const limit = await seed("0035");
      await enqueueWelcome(tx, limit.id, config);
      await drainWelcomeQueue(scoped, { ...config, maxGreetings: 1 }, sender);
      assert.equal(sends, 2, "Monthly cap prevents new greetings");
      const human = await seed("0036");
      const humanId = await enqueueWelcome(tx, human.id, config);
      await routeLeadWebhook(scoped, payload(human.phone, "human-request", "Falar com corretor"), config, interpretation);
      assert.equal((await tx.irisLeadSession.findUniqueOrThrow({ where: { id: humanId! } })).state, "HANDOFF");
      const repliesBefore = await tx.irisLeadMessage.count({ where: { sessionId: humanId!, kind: "REPLY" } });
      await routeLeadWebhook(scoped, payload(human.phone, "after-handoff", "Olá"), config, interpretation);
      assert.equal(await tx.irisLeadMessage.count({ where: { sessionId: humanId!, kind: "REPLY" } }), repliesBefore);
      const echo = { entry: [{ changes: [{ field: "smb_message_echoes", value: { metadata: { phone_number_id: config.phoneNumberId }, message_echoes: [{ id: "echo-1", to: human.phone, type: "text", text: { body: "Sou o corretor" } }] } }] }] };
      await routeLeadWebhook(scoped, echo, config, interpretation);
      assert.equal((await tx.irisLeadSession.findUniqueOrThrow({ where: { id: humanId! } })).state, "HUMAN");
      assert.equal(await tx.irisLeadMessage.count({ where: { sessionId: humanId!, state: "PENDING" } }), 0);
      const wrongNumber = payload(lead.phone, "wrong-number", "Olá");
      wrongNumber.entry[0].changes[0].value.metadata.phone_number_id = "987654";
      assert.deepEqual(await routeLeadWebhook(scoped, wrongNumber, config, interpretation), wrongNumber);
      const expired = await seed("0037");
      const expiredId = await enqueueWelcome(tx, expired.id, config);
      await tx.irisLeadMessage.updateMany({ where: { sessionId: expiredId! }, data: { state: "CANCELLED" } });
      await tx.irisLeadSession.update({ where: { id: expiredId! }, data: { state: "ACTIVE", lastInboundAt: new Date(Date.now() - 25 * 3600000) } });
      await tx.irisLeadMessage.create({ data: { sessionId: expiredId!, kind: "REPLY", text: "Expired reply" } });
      await drainWelcomeQueue(scoped, { ...config, maxGreetings: 1 }, sender);
      assert.equal((await tx.irisLeadMessage.findFirstOrThrow({ where: { sessionId: expiredId!, kind: "REPLY" } })).state, "CANCELLED");
      // Only the synthetic lead created above, inside this rollback transaction.
      await tx.portalLead.delete({ where: { id: lead.id } });
      const afterDeletion = await seed("0031");
      assert.equal(await enqueueWelcome(tx, afterDeletion.id, config), null, "Opt-out survives deletion of the original lead");
      throw rollback;
    }, { timeout: 90000 });
  } catch (error) { if (error !== rollback) throw error; }
  assert.equal(await db.irisLeadSession.count(), 0, "Synthetic sessions rolled back");
  assert.deepEqual(await db.$queryRaw`SELECT count(*)::int AS count, md5(string_agg(id::text || ':' || "demiSuites"::text, ',' ORDER BY id)) AS hash FROM "Property"`, before);
  console.log("PASS: isolated database; welcome/deduplication, consent, Jaguary exclusion, unchanged legacy payload, inbound/quick reply, CRM history, opt-out, disabled ownership, delivery reconciliation, no retry on timeout, monthly cap, Demi-suítes unchanged; fixtures rolled back. No live messages or AI calls.");
}
main().finally(() => db.$disconnect());
