import assert from "node:assert/strict";
import test from "node:test";
import { createInvitationToken, invitationAgentId, invitationCredential, INVITE_LIFETIME, validInvitation } from "./agent-invitation";
import { isPublicPath } from "../privacy/consent";

const now = 1800000000000;
const agent = { id: 42, active: false, role: "CAPTADOR", passwordHash: invitationCredential() };
test("convite nunca é tratado como página pública de publicidade", () => {
  assert.equal(isPublicPath("/convite-corretor#secret"), false);
  assert.equal(isPublicPath("/convite-corretor/"), false);
  assert.equal(isPublicPath("/imoveis"), true);
});
test("convite válido permite somente o corretor pendente correto e expira em 48h", () => {
  const token = createInvitationToken(agent.id, agent.passwordHash, now);
  assert.equal(invitationAgentId(token), 42);
  assert.equal(validInvitation(token, agent, now), true);
  assert.equal(validInvitation(token, agent, now + INVITE_LIFETIME), false);
  assert.equal(validInvitation(token, { ...agent, id: 43 }, now), false);
  assert.equal(validInvitation(token, { ...agent, role: "ADMIN" }, now), false);
  assert.equal(validInvitation(token, { ...agent, active: true }, now), false);
});
test("alterar id, validade ou assinatura não permite usar convite", () => {
  const token = createInvitationToken(agent.id, agent.passwordHash, now);
  assert.equal(validInvitation(token.replace(/^42/, "43"), { ...agent, id: 43 }, now), false);
  assert.equal(validInvitation(token.replace(String(now + INVITE_LIFETIME), String(now + INVITE_LIFETIME - 1)), agent, now), false);
  assert.equal(validInvitation(token.slice(0, -5) + "abcde", agent, now), false);
  assert.equal(invitationAgentId("invalid"), null);
});
test("senha criada ou credencial renovada invalida o link antigo", () => {
  const token = createInvitationToken(agent.id, agent.passwordHash, now);
  assert.equal(validInvitation(token, { ...agent, passwordHash: "f".repeat(128) }, now), false);
  assert.equal(validInvitation(token, { ...agent, passwordHash: invitationCredential() }, now), false);
});
