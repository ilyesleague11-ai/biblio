import { randomUUID } from "node:crypto";
import type { CopyStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { MAX_COPIES_PER_OPERATION } from "@/lib/constants";
import { badRequest, conflict, notFound } from "../errors";
import { requireStaff, isStaff } from "./guards";
import type { Actor, Tx } from "./types";

export interface BookDTO {
  id: number;
  title: string;
  author: string;
  category: string;
  isbn: string;
  total: number;
  available: number;
  copies: { id: number; inventoryCode: string; status: CopyStatus }[];
}

type Row = {
  id: number;
  title: string;
  author: string;
  isbn: string;
  category: { name: string };
  copies: { id: number; inventoryCode: string; status: CopyStatus }[];
};

export function toBookDTO(b: Row, withCopies: boolean): BookDTO {
  const live = b.copies.filter((c) => c.status !== "RETIRED");
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category.name,
    isbn: b.isbn,
    total: live.length,
    available: live.filter((c) => c.status === "AVAILABLE").length,
    copies: withCopies ? b.copies : [],
  };
}

const include = {
  category: true,
  copies: { orderBy: { id: "asc" as const }, select: { id: true, inventoryCode: true, status: true } },
};

export async function listBooks(
  f: { q?: string; category?: string; availableOnly?: boolean },
  actor: Actor,
): Promise<BookDTO[]> {
  const q = f.q?.trim();
  const rows = await prisma.book.findMany({
    where: {
      deletedAt: null,
      ...(f.category ? { category: { name: f.category } } : {}),
      // Recherche champ par champ (pas de concaténation titre+auteur+isbn).
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { author: { contains: q, mode: "insensitive" as const } },
              { isbn: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
      ...(f.availableOnly ? { copies: { some: { status: "AVAILABLE" as const } } } : {}),
    },
    include,
    orderBy: { id: "asc" },
  });
  return rows.map((r) => toBookDTO(r, isStaff(actor)));
}

export async function getBook(id: number, actor: Actor): Promise<BookDTO> {
  const b = await prisma.book.findFirst({ where: { id, deletedAt: null }, include });
  if (!b) throw notFound("Livre introuvable.");
  return toBookDTO(b, isStaff(actor));
}

export async function listCategories(): Promise<string[]> {
  const rows = await prisma.category.findMany({ where: { books: { some: { deletedAt: null } } }, orderBy: { name: "asc" } });
  return rows.map((c) => c.name);
}

async function addCopies(tx: Tx, bookId: number, n: number) {
  if (n <= 0) return;
  const existing = await tx.bookCopy.count({ where: { bookId } });
  await tx.bookCopy.createMany({
    data: Array.from({ length: n }, (_, i) => ({
      bookId,
      inventoryCode: `B${bookId}-${String(existing + i + 1).padStart(3, "0")}`,
    })),
  });
}

export interface BookInput {
  title: string;
  author: string;
  category: string;
  isbn?: string;
}

export async function createBook(actor: Actor, input: BookInput & { copies: number }) {
  requireStaff(actor);
  return prisma.$transaction(async (tx) => {
    if (input.isbn && (await tx.book.findUnique({ where: { isbn: input.isbn } }))) throw conflict("Cet ISBN est déjà utilisé.");
    const cat = await tx.category.upsert({ where: { name: input.category }, update: {}, create: { name: input.category } });
    const book = await tx.book.create({
      data: { title: input.title, author: input.author, categoryId: cat.id, isbn: input.isbn || `TMP-${randomUUID()}` },
    });
    if (!input.isbn) await tx.book.update({ where: { id: book.id }, data: { isbn: `978-9973-${book.id}` } });
    await addCopies(tx, book.id, input.copies);
    return { id: book.id };
  });
}

/** Édition : on peut AJOUTER des exemplaires (0–10) ; le retrait passe par retireCopy (traçable). */
export async function updateBook(actor: Actor, id: number, input: BookInput & { addCopies: number }) {
  requireStaff(actor);
  await prisma.$transaction(async (tx) => {
    const book = await tx.book.findFirst({ where: { id, deletedAt: null } });
    if (!book) throw notFound("Livre introuvable.");
    const isbn = input.isbn || book.isbn;
    const dup = await tx.book.findFirst({ where: { isbn, NOT: { id } } });
    if (dup) throw conflict("Cet ISBN est déjà utilisé.");
    const cat = await tx.category.upsert({ where: { name: input.category }, update: {}, create: { name: input.category } });
    await tx.book.update({ where: { id }, data: { title: input.title, author: input.author, isbn, categoryId: cat.id } });
    await addCopies(tx, id, Math.min(MAX_COPIES_PER_OPERATION, Math.max(0, input.addCopies)));
  });
}

/** Archivage (suppression logique) : refusé s'il reste un prêt actif ou une réservation active ; l'historique est conservé. */
export async function archiveBook(actor: Actor, id: number) {
  requireStaff(actor);
  await prisma.$transaction(async (tx) => {
    const book = await tx.book.findFirst({ where: { id, deletedAt: null } });
    if (!book) throw notFound("Livre introuvable.");
    const [loans, reservations] = await Promise.all([
      tx.loan.count({ where: { bookId: id, returnedAt: null } }),
      tx.reservation.count({ where: { bookId: id, status: "ACTIVE" } }),
    ]);
    if (loans || reservations) throw conflict("Suppression impossible : prêts ou réservations en cours.");
    await tx.book.update({ where: { id }, data: { deletedAt: new Date() } });
    await tx.bookCopy.updateMany({ where: { bookId: id }, data: { status: "RETIRED" } });
  });
}

/** Retire un exemplaire du circuit (perdu, endommagé…). Seul un exemplaire disponible peut être retiré. */
export async function retireCopy(actor: Actor, copyId: number) {
  requireStaff(actor);
  const r = await prisma.bookCopy.updateMany({ where: { id: copyId, status: "AVAILABLE" }, data: { status: "RETIRED" } });
  if (r.count === 0) throw conflict("Seul un exemplaire disponible peut être retiré.");
}

export function assertCopiesCount(n: number, min: number) {
  if (!Number.isInteger(n) || n < min || n > MAX_COPIES_PER_OPERATION) {
    throw badRequest(`Le nombre d’exemplaires doit être compris entre ${min} et ${MAX_COPIES_PER_OPERATION}.`);
  }
}
