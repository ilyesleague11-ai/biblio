import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { forbidden, unauthorized } from "@/server/errors";

export const SESSION_COOKIE = "bs_session";
const MAX_AGE = 8 * 60 * 60;

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET manquant ou trop court (32 caractères minimum).");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Le rôle et l'état du compte sont relus en base à chaque requête : une suppression ou un changement de rôle est immédiat. */
export async function loadSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    const u = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, email: true, role: true, mustChangePassword: true },
    });
    return u;
  } catch {
    return null;
  }
}
export const getSession = cache(loadSession);

/** Pour les pages (Server Components) : redirige au lieu de lever une erreur. */
export async function requirePage(roles?: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/password");
  if (roles && !roles.includes(user.role)) redirect("/");
  return user;
}

/** Pour les routes API : lève une AppError (401/403). */
export async function requireApiUser(roles: Role[], allowMustChange = false): Promise<SessionUser> {
  const user = await loadSession();
  if (!user) throw unauthorized();
  if (user.mustChangePassword && !allowMustChange) throw forbidden("Changement de mot de passe requis.");
  if (roles.length && !roles.includes(user.role)) throw forbidden();
  return user;
}
