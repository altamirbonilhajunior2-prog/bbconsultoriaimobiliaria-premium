import assert from "node:assert/strict";
import test from "node:test";
import { agentLinkCounts, deleteBroker } from "./agent-deletion";

function fixture(links = 0) {
  const writes: { model: string; args: unknown }[] = [];
  const agent = { id: 7, role: "CAPTADOR", email: "broker@example.test", active: true, _count: { ...Object.fromEntries(Object.keys(agentLinkCounts).map(k => [k, 0])), clients: links } };
  const replacement = { active: true };
  const db = {
    agent: { findUnique: async ({ where }: { where: { id: number } }) => where.id === 7 ? agent : replacement, delete: async (args: unknown) => { writes.push({ model: "agent.delete", args }); } },
    ...Object.fromEntries(["owner", "property", "client", "portalLead", "irisConversation"].map(model => [model, { updateMany: async (args: unknown) => { writes.push({ model, args }); return { count: 1 }; } }])),
  };
  return { agent, replacement, writes, tx: db as unknown as Parameters<typeof deleteBroker>[0] };
}
test("exclui corretor sem vínculos, ativo ou inativo, sem excluir outros registros", async () => {
  for (const active of [true, false]) {
    const f = fixture(); f.agent.active = active;
    await deleteBroker(f.tx, 7, null, "admin@example.test");
    assert.deepEqual(f.writes, [{ model: "agent.delete", args: { where: { id: 7 } } }]);
  }
});
test("impede exclusão de administrador, próprio acesso e responsável inválido", async () => {
  const f = fixture(2);
  await assert.rejects(deleteBroker(f.tx, 7, null, "admin@example.test"), /responsável/);
  await assert.rejects(deleteBroker(f.tx, 7, 7, "admin@example.test"), /responsável/);
  await assert.rejects(deleteBroker(f.tx, 7, 8, f.agent.email), /próprio/);
  f.agent.role = "ADMIN";
  await assert.rejects(deleteBroker(f.tx, 7, 8, "admin@example.test"), /administradores/);
  f.agent.role = "CAPTADOR"; f.replacement.active = false;
  await assert.rejects(deleteBroker(f.tx, 7, 8, "admin@example.test"), /ativo/);
  assert.deepEqual(f.writes, []);
});
test("transfere cadastros antes de excluir, sem editar atendimentos, visitas, propostas ou assinaturas", async () => {
  const f = fixture(2);
  await deleteBroker(f.tx, 7, 8, "admin@example.test");
  assert.equal(f.writes.at(-1)?.model, "agent.delete");
  assert.ok(f.writes.some(w => w.model === "client"));
  assert.ok(f.writes.some(w => w.model === "portalLead"));
  assert.ok(f.writes.every(w => !/visit|proposal|commercialEvent/i.test(w.model)));
});
