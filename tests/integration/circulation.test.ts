/**
 * Tests d'intégration sur une VRAIE base PostgreSQL migrée (aucun mock).
 * Activés uniquement si TEST_DATABASE_URL est défini (base dédiée : les tests créent leurs propres données).
 *   PowerShell : $env:TEST_DATABASE_URL="postgresql://..." ; npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
type Svc = {
  prisma: typeof import("@/lib/db").prisma;
  circ: typeof import("@/server/services/circulation");
  users: typeof import("@/server/services/users");
  books: typeof import("@/server/services/books");
};
let s: Svc;
const tag = Math.random().toString(36).slice(2, 8);
const staff = { id: 0, role: "LIBRARIAN" as const };
const admin = { id: 0, role: "ADMIN" as const };

async function mkStudent(n: string) {
  return s.prisma.user.create({ data: { name: `T-${n}`, email: `${n}-${tag}@t.io`, passwordHash: "x", role: "STUDENT" } });
}
async function mkBook(copies: number) {
  const cat = await s.prisma.category.upsert({ where: { name: "Test" }, update: {}, create: { name: "Test" } });
  const b = await s.prisma.book.create({
    data: { title: `Livre ${Math.random()}`, author: "A", isbn: `T-${Math.random()}`, categoryId: cat.id },
  });
  await s.prisma.bookCopy.createMany({
    data: Array.from({ length: copies }, (_, i) => ({ bookId: b.id, inventoryCode: `T${b.id}-${i}` })),
  });
  return b;
}

describe.skipIf(!url)("circulation (PostgreSQL réel)", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    s = {
      prisma: (await import("@/lib/db")).prisma,
      circ: await import("@/server/services/circulation"),
      users: await import("@/server/services/users"),
      books: await import("@/server/services/books"),
    };
    const a = await s.prisma.user.create({ data: { name: "Admin T", email: `adm-${tag}@t.io`, passwordHash: "x", role: "ADMIN" } });
    admin.id = a.id;
    const l = await s.prisma.user.create({ data: { name: "Biblio T", email: `bib-${tag}@t.io`, passwordHash: "x", role: "LIBRARIAN" } });
    staff.id = l.id;
  });
  afterAll(async () => s?.prisma.$disconnect());

  it("20 réservations simultanées sur 1 seul exemplaire : exactement 1 réussit", async () => {
    const book = await mkBook(1);
    const students = await Promise.all(Array.from({ length: 20 }, (_, i) => mkStudent(`race${i}`)));
    const results = await Promise.allSettled(students.map((u) => s.circ.createReservation({ id: u.id, role: "STUDENT" }, book.id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const copies = await s.prisma.bookCopy.findMany({ where: { bookId: book.id } });
    expect(copies.filter((c) => c.status === "RESERVED")).toHaveLength(1);
  });

  it("20 emprunts simultanés sur 1 seul exemplaire : exactement 1 réussit", async () => {
    const book = await mkBook(1);
    const students = await Promise.all(Array.from({ length: 20 }, (_, i) => mkStudent(`loan${i}`)));
    const results = await Promise.allSettled(students.map((u) => s.circ.createLoan(staff, { userId: u.id, bookId: book.id })));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("le retour est idempotent : le second retour est refusé", async () => {
    const book = await mkBook(1);
    const u = await mkStudent("ret");
    const { id } = await s.circ.createLoan(staff, { userId: u.id, bookId: book.id });
    await s.circ.returnLoan(staff, id);
    await expect(s.circ.returnLoan(staff, id)).rejects.toThrow("Retour déjà enregistré.");
    const copy = await s.prisma.bookCopy.findFirstOrThrow({ where: { bookId: book.id } });
    expect(copy.status).toBe("AVAILABLE");
  });

  it("un étudiant ne peut pas emprunter deux fois le même livre", async () => {
    const book = await mkBook(2);
    const u = await mkStudent("dup");
    await s.circ.createLoan(staff, { userId: u.id, bookId: book.id });
    await expect(s.circ.createLoan(staff, { userId: u.id, bookId: book.id })).rejects.toThrow("déjà emprunté");
  });

  it("limite de 5 emprunts actifs", async () => {
    const u = await mkStudent("max5");
    for (let i = 0; i < 5; i++) await s.circ.createLoan(staff, { userId: u.id, bookId: (await mkBook(1)).id });
    await expect(s.circ.createLoan(staff, { userId: u.id, bookId: (await mkBook(1)).id })).rejects.toThrow("Limite de 5");
  });

  it("limite de 3 réservations ; une réservation convertie utilise son exemplaire", async () => {
    const u = await mkStudent("max3");
    const actor = { id: u.id, role: "STUDENT" as const };
    const books = [await mkBook(1), await mkBook(1), await mkBook(1), await mkBook(1)];
    for (const b of books.slice(0, 3)) await s.circ.createReservation(actor, b.id);
    await expect(s.circ.createReservation(actor, books[3].id)).rejects.toThrow("Maximum 3");
    const res = await s.prisma.reservation.findFirstOrThrow({ where: { userId: u.id, bookId: books[0].id } });
    await s.circ.createLoan(staff, { userId: u.id, bookId: books[0].id });
    const after = await s.prisma.reservation.findUniqueOrThrow({ where: { id: res.id } });
    expect(after.status).toBe("CONVERTED");
    const loan = await s.prisma.loan.findFirstOrThrow({ where: { userId: u.id, bookId: books[0].id } });
    expect(loan.copyId).toBe(res.copyId);
  });

  it("matrice d'autorisations au niveau des services", async () => {
    const book = await mkBook(1);
    const u = await mkStudent("authz");
    const student = { id: u.id, role: "STUDENT" as const };
    await expect(s.circ.createLoan(student, { userId: u.id, bookId: book.id })).rejects.toThrow("Accès refusé");
    await expect(s.circ.returnLoan(student, 1)).rejects.toThrow("Accès refusé");
    await expect(s.circ.createReservation(staff, book.id)).rejects.toThrow("réservée aux étudiants");
    await expect(s.books.createBook(student, { title: "x", author: "y", category: "z", copies: 1 })).rejects.toThrow("Accès refusé");
    await expect(s.users.createUser(staff, { name: "n", email: `n-${tag}@t.io`, role: "STUDENT" })).rejects.toThrow("Accès refusé");
  });

  it("un étudiant ne peut pas annuler la réservation d'un autre", async () => {
    const book = await mkBook(1);
    const a = await mkStudent("ca");
    const b = await mkStudent("cb");
    const { id } = await s.circ.createReservation({ id: a.id, role: "STUDENT" }, book.id);
    await expect(s.circ.cancelReservation({ id: b.id, role: "STUDENT" }, id)).rejects.toThrow("Accès refusé");
    await s.circ.cancelReservation(staff, id);
    const copy = await s.prisma.bookCopy.findFirstOrThrow({ where: { bookId: book.id } });
    expect(copy.status).toBe("AVAILABLE");
  });

  it("archivage d'un livre refusé s'il a un prêt actif", async () => {
    const book = await mkBook(1);
    const u = await mkStudent("arch");
    await s.circ.createLoan(staff, { userId: u.id, bookId: book.id });
    await expect(s.books.archiveBook(staff, book.id)).rejects.toThrow("Suppression impossible");
  });

  it("règles administrateur : pas d'auto-modification, pas de suppression avec prêt actif", async () => {
    await expect(s.users.setRole(admin, admin.id, "STUDENT")).rejects.toThrow("propre rôle");
    await expect(s.users.deleteUser(admin, admin.id)).rejects.toThrow("vous supprimer");
    const book = await mkBook(1);
    const u = await mkStudent("delu");
    await s.circ.createLoan(staff, { userId: u.id, bookId: book.id });
    await expect(s.users.deleteUser(admin, u.id)).rejects.toThrow("emprunts en cours");
  });

  it("l'index partiel refuse deux prêts actifs sur le même exemplaire", async () => {
    const book = await mkBook(1);
    const [a, b] = [await mkStudent("ix1"), await mkStudent("ix2")];
    const copy = await s.prisma.bookCopy.findFirstOrThrow({ where: { bookId: book.id } });
    const d = new Date("2026-01-01T00:00:00Z");
    const mk = (userId: number) => s.prisma.loan.create({ data: { userId, bookId: book.id, copyId: copy.id, borrowedAt: d, dueAt: d } });
    await mk(a.id);
    await expect(mk(b.id)).rejects.toThrow();
  });
});
