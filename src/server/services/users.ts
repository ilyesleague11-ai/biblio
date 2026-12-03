import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { conflict, forbidden, notFound } from "../errors";
import { requireAdmin } from "./guards";
import type { Actor, Tx } from "./types";

const COST = 12;
export const hashPassword = (p: string) => bcrypt.hash(p, COST);
const tempPassword = () => randomBytes(9).toString("base64url");

export async function listUsers() {
  const rows = await prisma.user.findMany({ where: { deletedAt: null }, orderBy: { id: "asc" } });
  return rows.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, mustChangePassword: u.mustChangePassword }));
}

/** Création : mot de passe temporaire généré, affiché UNE fois, changement obligatoire à la première connexion. */
export async function createUser(actor: Actor, input: { name: string; email: string; role: Role }) {
  requireAdmin(actor);
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw conflict("E-mail déjà utilisé.");
  const pwd = tempPassword();
  const u = await prisma.user.create({
    data: { ...input, passwordHash: await hashPassword(pwd), mustChangePassword: true },
  });
  return { id: u.id, temporaryPassword: pwd };
}

const adminCount = (tx: Tx) => tx.user.count({ where: { role: "ADMIN", deletedAt: null } });

export async function setRole(actor: Actor, userId: number, role: Role) {
  requireAdmin(actor);
  if (userId === actor.id) throw forbidden("Vous ne pouvez pas modifier votre propre rôle.");
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2, 0)`;
    const u = await tx.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!u) throw notFound("Utilisateur introuvable.");
    if (u.role === "ADMIN" && role !== "ADMIN" && (await adminCount(tx)) < 2) {
      throw conflict("Il doit rester au moins un administrateur.");
    }
    await tx.user.update({ where: { id: userId }, data: { role } });
  });
}

/** Suppression logique (l'historique des prêts est conservé). */
export async function deleteUser(actor: Actor, userId: number) {
  requireAdmin(actor);
  if (userId === actor.id) throw forbidden("Impossible de vous supprimer.");
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2, 0)`;
    const u = await tx.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!u) throw notFound("Utilisateur introuvable.");
    if (u.role === "ADMIN" && (await adminCount(tx)) < 2) throw conflict("Il doit rester au moins un administrateur.");
    if (await tx.loan.count({ where: { userId, returnedAt: null } })) {
      throw conflict("Cet utilisateur a des emprunts en cours.");
    }
    const active = await tx.reservation.findMany({ where: { userId, status: "ACTIVE" } });
    for (const r of active) {
      await tx.reservation.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
      await tx.bookCopy.updateMany({ where: { id: r.copyId, status: "RESERVED" }, data: { status: "AVAILABLE" } });
    }
    await tx.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
  });
}

export async function resetPassword(actor: Actor, userId: number) {
  requireAdmin(actor);
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!u) throw notFound("Utilisateur introuvable.");
  const pwd = tempPassword();
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(pwd), mustChangePassword: true } });
  return { temporaryPassword: pwd };
}

export async function changeOwnPassword(userId: number, current: string, next: string) {
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) throw forbidden("Mot de passe actuel incorrect.");
  if (current === next) throw conflict("Le nouveau mot de passe doit être différent de l’actuel.");
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } });
}
