import { createHash, randomBytes } from "node:crypto";
import { SigningError } from "./model";

export const LINK_LIFETIME = 7 * 24 * 3600000;
export function newSigningToken() { return randomBytes(32).toString("base64url"); }
export function tokenHash(token: unknown) {
  if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) throw new SigningError("Link inválido, expirado ou revogado. Solicite uma nova ficha ao corretor.");
  return createHash("sha256").update(token).digest("hex");
}
export function assertAvailable(link: { expiresAt: Date; revokedAt: Date | null } | null, now = new Date()) {
  if (!link || link.revokedAt || link.expiresAt <= now) throw new SigningError("Link inválido, expirado ou revogado. Solicite uma nova ficha ao corretor.");
}
export async function readLimitedJson(request: Request, max = 850000): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new SigningError("Formato inválido.");
  const reader = request.body?.getReader();
  if (!reader) throw new SigningError("Pedido vazio.");
  const chunks: Uint8Array[] = []; let length = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    length += value.length;
    if (length > max) { await reader.cancel(); throw new SigningError("Ficha ou assinatura muito grande."); }
    chunks.push(value);
  }
  const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new SigningError("Pedido inválido.");
  return body as Record<string, unknown>;
}
export const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow, noarchive", "Referrer-Policy": "no-referrer" };
