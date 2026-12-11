import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const INVITE_PREFIX = "invite:";
export const INVITE_LIFETIME = 48 * 60 * 60 * 1000;
export function invitationCredential() {
  return INVITE_PREFIX + randomBytes(32).toString("hex");
}
export function isPendingInvitation(hash: string) {
  return hash.startsWith(INVITE_PREFIX);
}
export function createInvitationToken(id: number, hash: string, now = Date.now()) {
  if (!isPendingInvitation(hash)) throw new Error("Este usuário não possui convite pendente.");
  const payload = `${id}.${now + INVITE_LIFETIME}`;
  return `${payload}.${createHmac("sha256", hash).update(payload).digest("base64url")}`;
}
export function invitationAgentId(token: string) {
  if (!/^\d+\.\d+\.[\w-]{43}$/.test(token) || token.length > 100) return null;
  const id = Number(token.split(".")[0]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
export function validInvitation(token: string, agent: { id: number; active: boolean; role: string; passwordHash: string }, now = Date.now()) {
  if (invitationAgentId(token) !== agent.id || agent.active || agent.role !== "CAPTADOR" || !isPendingInvitation(agent.passwordHash)) return false;
  const [id, expires, signature] = token.split(".");
  const expiry = Number(expires);
  if (!Number.isSafeInteger(expiry) || expiry <= now || expiry > now + INVITE_LIFETIME) return false;
  const expected = createHmac("sha256", agent.passwordHash).update(`${id}.${expires}`).digest("base64url");
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
