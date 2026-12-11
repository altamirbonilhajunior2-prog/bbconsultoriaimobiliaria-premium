"use server";

import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { revalidatePath } from "next/cache";
import { prisma } from "../../lib/prisma";
import { invitationAgentId, validInvitation } from "../../lib/admin/agent-invitation";

const unavailable = "Convite inválido, expirado ou já utilizado. Solicite um novo link ao administrador.";
export async function acceptBrokerInvitation(token: string, emailValue: string, password: string, confirmation: string) {
  const id = typeof token === "string" ? invitationAgentId(token) : null;
  if (!id) return { error: unavailable };
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180 || email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) return { error: "Informe um e-mail válido para seu acesso individual." };
  if (typeof password !== "string" || password.length < 12 || password.length > 128 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) return { error: "Use de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo." };
  if (password !== confirmation) return { error: "As senhas não conferem." };
  const agent = await prisma.agent.findUnique({ where: { id }, select: { id: true, active: true, role: true, passwordHash: true } });
  if (!agent || !validInvitation(token, agent)) return { error: unavailable };
  const salt = randomBytes(32).toString("hex");
  const hash = ((await promisify(scrypt)(password, salt, 64)) as Buffer).toString("hex");
  try {
    const updated = await prisma.agent.updateMany({
      where: { id, active: false, role: "CAPTADOR", passwordHash: agent.passwordHash },
      data: { email, passwordHash: hash, passwordSalt: salt, active: true },
    });
    if (updated.count !== 1) return { error: unavailable };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { error: "Este e-mail não está disponível. Use outro ou fale com o administrador." };
    return { error: "Não foi possível concluir o acesso. Tente novamente." };
  }
  revalidatePath("/admin/captadores");
  return { success: true };
}
