import assert from "node:assert/strict";
import test from "node:test";
import { setClientActive } from "./activation";

test("inactivation and reactivation preserve the client and linked history", async () => {
  const client = { id: 18, status: "ATIVO", name: "Cliente", phone: "5512999990000", history: [1, 2], leads: [34], visits: [8], proposals: [9] };
  const original = structuredClone(client);
  const db = { client: { updateMany: async ({ where, data }: { where: { id: number; status: string | { not: string } }; data: { status: string } }) => {
    if (where.id !== client.id || (typeof where.status === "string" ? client.status !== where.status : client.status === where.status.not)) return { count: 0 };
    Object.assign(client, data);
    return { count: 1 };
  } } } as unknown as Parameters<typeof setClientActive>[0];
  assert.equal((await setClientActive(db, 18, false, true)).count, 1);
  assert.deepEqual(client, { ...original, status: "INATIVO" });
  assert.equal((await setClientActive(db, 18, false, true)).count, 0);
  assert.equal((await setClientActive(db, 18, true, true)).count, 1);
  assert.deepEqual(client, original);
  client.status = "CONVERTIDO";
  assert.equal((await setClientActive(db, 18, true, true)).count, 0);
  assert.equal(client.status, "CONVERTIDO");
});

test("unauthorized and invalid requests cannot change data", async () => {
  const db = {} as Parameters<typeof setClientActive>[0];
  await assert.rejects(setClientActive(db, 18, false, false), /administradores/);
  for (const id of [0, -1, 1.5, NaN]) await assert.rejects(setClientActive(db, id, false, true), /inválida/);
});
