/**
 * Seed à partir du JSON golden (prisma/seed-data/prototype-golden.json), extrait du prototype par extract-golden.cjs.
 * Les dates du golden sont décalées pour que le jeu de données soit "relatif à aujourd'hui", comme dans le prototype.
 * Idempotent : vide les tables métier puis les recrée (usage démonstration / développement).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient, type Role } from "@prisma/client";
import { addDays, daysBetween, toDate, todayStr } from "../src/lib/dates";
import { runMaintenance } from "../src/server/services/maintenance";

const prisma = new PrismaClient();

interface Golden {
  generatedOn: string;
  users: { id: number; n: string; e: string; r: "etudiant" | "biblio" | "admin" }[];
  books: { id: number; t: string; a: string; c: string; isbn: string; copies: number }[];
  loans: { id: number; u: number; b: number; c: number; out: string; due: string; ret: string | null }[];
  reservations: { id: number; u: number; b: number; c: number; d: string; exp: string }[];
}
const golden: Golden = JSON.parse(readFileSync(path.join(__dirname, "seed-data", "prototype-golden.json"), "utf8"));
const ROLE: Record<Golden["users"][number]["r"], Role> = { etudiant: "STUDENT", biblio: "LIBRARIAN", admin: "ADMIN" };

async function main() {
  const password = process.env.SEED_PASSWORD || "Demo#2026!";
  if (password.length < 10) throw new Error("SEED_PASSWORD doit contenir au moins 10 caractères.");
  const delta = daysBetween(golden.generatedOn, todayStr());
  const shift = (s: string) => toDate(addDays(s, delta));

  // Remet les séquences à zéro pour des identifiants stables (1..6 pour les utilisateurs).
  await prisma.$executeRawUnsafe(
    `TRUNCATE "Notification","Loan","Reservation","BookCopy","Book","Category","User" RESTART IDENTITY CASCADE`,
  );

  const passwordHash = await bcrypt.hash(password, 12);
  for (const u of golden.users) {
    await prisma.user.create({ data: { id: u.id, name: u.n, email: u.e, role: ROLE[u.r], passwordHash } });
  }

  const categories = new Map<string, number>();
  for (const name of [...new Set(golden.books.map((b) => b.c))]) {
    categories.set(name, (await prisma.category.create({ data: { name } })).id);
  }

  // Les identifiants d'exemplaires du golden (100, 101…) sont attribués séquentiellement, livre par livre.
  const copyDbId = new Map<number, number>();
  let goldenCopyId = 100;
  for (const b of golden.books) {
    await prisma.book.create({ data: { id: b.id, title: b.t, author: b.a, isbn: b.isbn, categoryId: categories.get(b.c)! } });
    for (let k = 0; k < b.copies; k++) {
      const c = await prisma.bookCopy.create({ data: { bookId: b.id, inventoryCode: `BS-${goldenCopyId}` } });
      copyDbId.set(goldenCopyId++, c.id);
    }
  }

  for (const l of golden.loans) {
    const copyId = copyDbId.get(l.c)!;
    await prisma.loan.create({
      data: {
        userId: l.u,
        bookId: l.b,
        copyId,
        borrowedAt: shift(l.out),
        dueAt: shift(l.due),
        returnedAt: l.ret ? shift(l.ret) : null,
      },
    });
    if (!l.ret) await prisma.bookCopy.update({ where: { id: copyId }, data: { status: "LOANED" } });
  }
  for (const r of golden.reservations) {
    const copyId = copyDbId.get(r.c)!;
    await prisma.reservation.create({
      data: { userId: r.u, bookId: r.b, copyId, createdAt: shift(r.d), expiresAt: shift(r.exp) },
    });
    await prisma.bookCopy.update({ where: { id: copyId }, data: { status: "RESERVED" } });
  }
  await prisma.notification.create({
    data: { userId: 1, message: "Bienvenue sur BiblioSmart ! Découvrez vos recommandations personnalisées.", type: "INFO" },
  });

  // Réalignement des séquences après insertion d'identifiants explicites.
  for (const t of ["User", "Book", "Loan", "Reservation"]) {
    await prisma.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${t}"','id'), COALESCE((SELECT MAX(id) FROM "${t}"), 1))`);
  }

  // Génère les notifications de retard attendues (3 prêts en retard dans le jeu golden).
  const m = await runMaintenance();

  const [users, books, copies, loans, active, res, notes] = await Promise.all([
    prisma.user.count(),
    prisma.book.count(),
    prisma.bookCopy.count(),
    prisma.loan.count(),
    prisma.loan.count({ where: { returnedAt: null } }),
    prisma.reservation.count({ where: { status: "ACTIVE" } }),
    prisma.notification.count(),
  ]);
  console.log({ users, books, copies, loans, activeLoans: active, reservations: res, notifications: notes, maintenance: m, delta });
  console.log("Attendu (golden) : users 6, books 25, copies 49, loans 23, activeLoans 7, reservations 2, notifications 4");
  console.log(`Comptes de démonstration : etudiant@univ.tn, biblio@univ.tn, admin@univ.tn — mot de passe : ${password}`);
}

main().finally(() => prisma.$disconnect());
