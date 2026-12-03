import { prisma } from "@/lib/db";
import { fmtFr, iso, todayStr, toDate } from "@/lib/dates";
import { notify } from "./notifications";

/**
 * Expire les réservations échues (exemplaire libéré + notification) et notifie les retards (une seule fois par prêt).
 * Idempotent et sûr en concurrence (updateMany conditionnels). Appelé : à l'ouverture de l'app (throttlé),
 * avant chaque emprunt/réservation, et par POST /api/cron/maintenance.
 */
export async function runMaintenance() {
  const today = toDate(todayStr());

  const expired = await prisma.reservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lt: today } },
    include: { book: { select: { title: true } } },
  });
  for (const r of expired) {
    await prisma.$transaction(async (tx) => {
      const u = await tx.reservation.updateMany({ where: { id: r.id, status: "ACTIVE" }, data: { status: "EXPIRED" } });
      if (u.count === 0) return;
      await tx.bookCopy.updateMany({ where: { id: r.copyId, status: "RESERVED" }, data: { status: "AVAILABLE" } });
      await notify(tx, r.userId, `Votre réservation de « ${r.book.title} » a expiré.`, "RESERVATION_EXPIRED");
    });
  }

  const late = await prisma.loan.findMany({
    where: { returnedAt: null, dueAt: { lt: today }, overdueNotifiedAt: null },
    include: { book: { select: { title: true } } },
  });
  for (const l of late) {
    await prisma.$transaction(async (tx) => {
      const u = await tx.loan.updateMany({
        where: { id: l.id, returnedAt: null, overdueNotifiedAt: null },
        data: { overdueNotifiedAt: new Date() },
      });
      if (u.count === 0) return;
      await notify(tx, l.userId, `Retard : « ${l.book.title} » devait être rendu le ${fmtFr(iso(l.dueAt))}.`, "OVERDUE");
    });
  }
  return { expired: expired.length, overdueNotified: late.length };
}

let last = 0;
export async function maintenanceThrottled(minIntervalMs = 30_000) {
  if (Date.now() - last < minIntervalMs) return;
  last = Date.now();
  await runMaintenance();
}
