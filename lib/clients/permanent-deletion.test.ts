import test from "node:test";
import assert from "node:assert/strict";
import { deleteClientPermanently, parseClientDeletion } from "./permanent-deletion";

test("exclusão exige confirmação explícita e versão válida", () => {
  const form = new FormData();
  form.set("clientId", "27"); form.set("version", "2026-12-08T12:00:00.000Z");
  assert.throws(() => parseClientDeletion(form), /confirme/);
  form.set("confirmation", "EXCLUIR");
  assert.throws(() => parseClientDeletion(form), /confirme/);
  form.set("confirmPermanentDeletion", "sim");
  assert.equal(parseClientDeletion(form).clientId, 27);
  form.set("clientId", "27abc"); assert.throws(() => parseClientDeletion(form), /inválido/);
  form.set("clientId", "27"); form.set("version", ""); assert.throws(() => parseClientDeletion(form), /Atualize/);
});

test("bloqueia não administrador, inexistente e ficha desatualizada sem excluir registros", async () => {
  const input = { clientId: 27, version: "2026-12-08T12:00:00.000Z" };
  let client: { status: string; updatedAt: Date } | null = { status: "ATIVO", updatedAt: new Date(input.version) };
  const tx = { $queryRaw: async () => [], client: { findUnique: async () => client } } as unknown as Parameters<typeof deleteClientPermanently>[0];
  await assert.rejects(deleteClientPermanently(tx, input, false), /administradores/);
  client.status = "INATIVO";
  await assert.rejects(deleteClientPermanently(tx, { ...input, version: new Date(0).toISOString() }, true), /outra tela/);
  client = null;
  await assert.rejects(deleteClientPermanently(tx, input, true), /não encontrado/);
});
