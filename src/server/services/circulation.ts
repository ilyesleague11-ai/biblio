import { prisma } from "@/lib/db";
import { addDays, fmtFr, todayStr, toDate } from "@/lib/dates";
import { LOAN_DAYS, MAX_ACTIVE_LOANS, MAX_RESERVATIONS, RESERVATION_DAYS } from "@/lib/constants";
import { conflict, forbidden, notFound } from "../errors";
import { requireStaff, requireStudent } from "./guards";
import { notify } from "./notifications";
import { runMaintenance } from "./maintenance";
import type { Actor, Tx } from "./types";

/** Verrou consultatif par utilisateur : sérialise les contrôles de quotas (5 prêts / 3 réservations). */
async function lockUser(tx: Tx, userId: number) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(1, ${userId}::int)`;
}

/** Sélectionne et verrouille un exemplaire disponible. SKIP LOCKED : deux demandes simultanées n'obtiennent jamais le même exemplaire. */
async function lockAvailableCopy(tx: Tx, bookId: number): Promise<number | null> {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM "BookCopy"
    WHERE "bookId" = ${bookId} AND status = 'AVAILABLE'
    ORDER BY id LIMIT 1
    FOR UPDATE SKIP LOCKED`;
  return rows[0]?.id ?? null;
}

/** Emprunt (personnel uniquement). Si l'étudiant a réservé ce livre, l'exemplaire réservé est utilisé. */
export async function createLoan(actor: Actor, input: { userId: number; bookId: number }) {
  requireStaff(actor);
  await runMaintenance();
  const { userId, bookId } = input;
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const student = await tx.user.findFirst({ where: { id: userId, deletedAt: null, role: "STUDENT" } });
    if (!student) throw notFound("Étudiant introuvable.");
    const book = await tx.book.findFirst({ where: { id: bookId, deletedAt: null } });
    if (!book) throw notFound("Livre introuvable.");

    if (await tx.loan.findFirst({ where: { userId, bookId, returnedAt: null } })) {
      throw conflict("Ce livre est déjà emprunté par cet étudiant.");
    }
    if ((await tx.loan.count({ where: { userId, returnedAt: null } })) >= MAX_ACTIVE_LOANS) {
      throw conflict(`Limite de ${MAX_ACTIVE_LOANS} emprunts atteinte.`);
    }

    let copyId: number;
    const res = await tx.reservation.findFirst({ where: { userId, bookId, status: "ACTIVE" } });
    if (res) {
      const u = await tx.reservation.updateMany({ where: { id: res.id, status: "ACTIVE" }, data: { status: "CONVERTED" } });
      if (u.count === 0) throw conflict("Cette réservation n’est plus active.");
      copyId = res.copyId;
    } else {
      const id = await lockAvailableCopy(tx, bookId);
      if (!id) throw conflict("Aucun exemplaire disponible.");
      copyId = id;
    }

    await tx.bookCopy.update({ where: { id: copyId }, data: { status: "LOANED" } });
    const today = todayStr();
    const dueAt = addDays(today, LOAN_DAYS);
    const loan = await tx.loan.create({
      data: { userId, bookId, copyId, borrowedAt: toDate(today), dueAt: toDate(dueAt) },
    });
    await notify(tx, userId, `Emprunt enregistré : « ${book.title} », retour avant le ${fmtFr(dueAt)}.`, "LOAN");
    return { id: loan.id };
  });
}

/** Retour (personnel). Idempotent : un second retour est refusé proprement. */
export async function returnLoan(actor: Actor, loanId: number) {
  requireStaff(actor);
  await prisma.$transaction(async (tx) => {
    const loan = await tx.loan.findUnique({ where: { id: loanId }, include: { book: { select: { title: true } } } });
    if (!loan) throw notFound("Prêt introuvable.");
    const u = await tx.loan.updateMany({ where: { id: loanId, returnedAt: null }, data: { returnedAt: toDate(todayStr()) } });
    if (u.count === 0) throw conflict("Retour déjà enregistré.");
    await tx.bookCopy.updateMany({ where: { id: loan.copyId, status: "LOANED" }, data: { status: "AVAILABLE" } });
    await notify(tx, loan.userId, `Retour enregistré : « ${loan.book.title} ». Merci !`, "RETURN");
  });
}

/** Réservation d'un exemplaire précis (étudiants uniquement) : 3 max, 3 jours, pas de file d'attente. */
export async function createReservation(actor: Actor, bookId: number) {
  requireStudent(actor);
  await runMaintenance();
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, actor.id);
    const book = await tx.book.findFirst({ where: { id: bookId, deletedAt: null } });
    if (!book) throw notFound("Livre introuvable.");
    if (await tx.loan.findFirst({ where: { userId: actor.id, bookId, returnedAt: null } })) {
      throw conflict("Vous avez déjà emprunté ce livre.");
    }
    if (await tx.reservation.findFirst({ where: { userId: actor.id, bookId, status: "ACTIVE" } })) {
      throw conflict("Vous avez déjà réservé ce livre.");
    }
    if ((await tx.reservation.count({ where: { userId: actor.id, status: "ACTIVE" } })) >= MAX_RESERVATIONS) {
      throw conflict(`Maximum ${MAX_RESERVATIONS} réservations simultanées.`);
    }
    const copyId = await lockAvailableCopy(tx, bookId);
    if (!copyId) throw conflict("Plus d’exemplaire disponible.");

    await tx.bookCopy.update({ where: { id: copyId }, data: { status: "RESERVED" } });
    const today = todayStr();
    const r = await tx.reservation.create({
      data: { userId: actor.id, bookId, copyId, createdAt: toDate(today), expiresAt: toDate(addDays(today, RESERVATION_DAYS)) },
    });
    await notify(tx, actor.id, `Exemplaire réservé : « ${book.title} » (retrait sous ${RESERVATION_DAYS} jours).`, "RESERVATION");
    return { id: r.id };
  });
}

/** Annulation : l'étudiant annule les siennes, le personnel toutes. */
export async function cancelReservation(actor: Actor, reservationId: number) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.reservation.findFirst({ where: { id: reservationId, status: "ACTIVE" } });
    if (!r) throw notFound("Réservation introuvable.");
    if (actor.role === "STUDENT" && r.userId !== actor.id) throw forbidden();
    const u = await tx.reservation.updateMany({ where: { id: r.id, status: "ACTIVE" }, data: { status: "CANCELLED" } });
    if (u.count === 0) throw conflict("Cette réservation n’est plus active.");
    await tx.bookCopy.updateMany({ where: { id: r.copyId, status: "RESERVED" }, data: { status: "AVAILABLE" } });
  });
}

/** Conversion d'une réservation en prêt (personnel). */
export async function convertReservation(actor: Actor, reservationId: number) {
  requireStaff(actor);
  const r = await prisma.reservation.findFirst({ where: { id: reservationId, status: "ACTIVE" } });
  if (!r) throw notFound("Réservation introuvable.");
  return createLoan(actor, { userId: r.userId, bookId: r.bookId });
}
