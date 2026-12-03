import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/session";
import { clearFailures, isLimited, recordFailure } from "@/lib/rate-limit";
import { AppError } from "@/server/errors";
import { parseBody, publicApi } from "@/server/http";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Mot de passe requis.").max(200),
});
// Comparaison factice pour ne pas révéler par le temps de réponse si l'e-mail existe.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-not-used", 12);

export const POST = publicApi(async ({ req }) => {
  const { email, password } = await parseBody(req, schema);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${ip}|${email}`;
  if (isLimited(key)) throw new AppError(429, "Trop de tentatives. Réessayez dans quelques minutes.");

  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    recordFailure(key);
    throw new AppError(401, "Identifiants invalides.");
  }
  clearFailures(key);
  await createSession(user.id);
  return { role: user.role, mustChangePassword: user.mustChangePassword };
});
