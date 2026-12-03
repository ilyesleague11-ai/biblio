import { prisma } from "@/lib/db";
import { iso, todayStr, toDate } from "@/lib/dates";
import { weeklyBuckets } from "@/lib/weekly";
import { loanStatus } from "@/lib/loan-status";
import { recommendationsFor } from "./recommendations";

const d = (x: Date | null) => (x ? iso(x) : null);

export async function studentDashboard(userId: number) {
  const today = todayStr();
  const [loans, reservations, notes, recos] = await Promise.all([
    prisma.loan.findMany({ where: { userId }, include: { book: { select: { title: true } } }, orderBy: { id: "desc" } }),
    prisma.reservation.findMany({
      where: { userId, status: "ACTIVE" },
      include: { book: { select: { title: true } } },
      orderBy: { id: "asc" },
    }),
    prisma.notification.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 4 }),
    recommendationsFor(userId),
  ]);
  const active = loans.filter((l) => !l.returnedAt);
  const rows = (ls: typeof loans) =>
    ls.map((l) => {
      const row = { id: l.id, title: l.book.title, borrowedAt: iso(l.borrowedAt), dueAt: iso(l.dueAt), returnedAt: d(l.returnedAt) };
      return { ...row, status: loanStatus(row, today) };
    });
  return {
    kpis: {
      active: active.length,
      overdue: active.filter((l) => iso(l.dueAt) < today).length,
      reservations: reservations.length,
      read: loans.filter((l) => l.returnedAt).length,
    },
    activeLoans: rows(active).sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    reservations: reservations.map((r) => ({ id: r.id, title: r.book.title, expiresAt: iso(r.expiresAt) })),
    notes: notes.map((n) => ({ id: n.id, message: n.message, date: iso(n.createdAt) })),
    recos,
  };
}

export async function studentHistory(userId: number) {
  const today = todayStr();
  const loans = await prisma.loan.findMany({
    where: { userId },
    include: { book: { select: { title: true } } },
    orderBy: [{ borrowedAt: "desc" }, { id: "desc" }],
  });
  return loans.map((l) => {
    const row = { id: l.id, title: l.book.title, borrowedAt: iso(l.borrowedAt), dueAt: iso(l.dueAt), returnedAt: d(l.returnedAt) };
    return { ...row, status: loanStatus(row, today) };
  });
}

export async function popularBooks(limit = 5) {
  const g = await prisma.loan.groupBy({
    by: ["bookId"],
    _count: { bookId: true },
    orderBy: [{ _count: { bookId: "desc" } }, { bookId: "asc" }],
    take: limit,
  });
  const books = await prisma.book.findMany({ where: { id: { in: g.map((x) => x.bookId) } }, select: { id: true, title: true } });
  const title = new Map(books.map((b) => [b.id, b.title]));
  return g.map((x) => ({ label: title.get(x.bookId) ?? "?", value: x._count.bookId }));
}

export async function librarianDashboard() {
  const today = toDate(todayStr());
  const [books, active, overdue, available, a, b, popular] = await Promise.all([
    prisma.book.count({ where: { deletedAt: null } }),
    prisma.loan.count({ where: { returnedAt: null } }),
    prisma.loan.count({ where: { returnedAt: null, dueAt: { lt: today } } }),
    prisma.bookCopy.count({ where: { status: "AVAILABLE" } }),
    prisma.loan.findMany({ orderBy: [{ borrowedAt: "desc" }, { id: "desc" }], take: 6, include: { user: true, book: true } }),
    prisma.loan.findMany({ where: { returnedAt: { not: null } }, orderBy: [{ returnedAt: "desc" }, { id: "desc" }], take: 6, include: { user: true, book: true } }),
    popularBooks(),
  ]);
  const seen = new Set<number>();
  const recent = [...a, ...b]
    .filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)))
    .map((l) => ({ id: l.id, date: iso(l.returnedAt ?? l.borrowedAt), kind: l.returnedAt ? "Retour" : "Emprunt", user: l.user.name, title: l.book.title }))
    .sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id)
    .slice(0, 6);
  return { kpis: { books, active, overdue, available }, recent, popular };
}

export async function adminDashboard() {
  const todayS = todayStr();
  const [users, books, loansTotal, overdue, loans, popular] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.book.count({ where: { deletedAt: null } }),
    prisma.loan.count(),
    prisma.loan.count({ where: { returnedAt: null, dueAt: { lt: toDate(todayS) } } }),
    prisma.loan.findMany({ select: { borrowedAt: true, book: { select: { category: { select: { name: true } } } } } }),
    popularBooks(),
  ]);
  const cats = new Map<string, number>();
  for (const l of loans) cats.set(l.book.category.name, (cats.get(l.book.category.name) ?? 0) + 1);
  const byCategory = [...cats.entries()].sort((x, y) => y[1] - x[1]).map(([label, value]) => ({ label, value }));
  const weeks = weeklyBuckets(loans.map((l) => iso(l.borrowedAt)), todayS).map(([i, value]) => ({
    label: i ? `Il y a ${i} sem.` : "Cette semaine",
    value,
  }));
  return { kpis: { users, books, loansTotal, overdue }, byCategory, weeks, popular };
}

export async function activeLoansForDesk() {
  const today = todayStr();
  const loans = await prisma.loan.findMany({
    where: { returnedAt: null },
    include: { user: true, book: true },
    orderBy: [{ dueAt: "asc" }, { id: "asc" }],
  });
  return loans.map((l) => {
    const row = { dueAt: iso(l.dueAt), returnedAt: null as string | null };
    return { id: l.id, userId: l.userId, bookId: l.bookId, userName: l.user.name, title: l.book.title, dueAt: row.dueAt, status: loanStatus(row, today) };
  });
}

export async function activeReservationsList() {
  const rows = await prisma.reservation.findMany({
    where: { status: "ACTIVE" },
    include: { user: true, book: true },
    orderBy: { id: "asc" },
  });
  return rows.map((r) => ({ id: r.id, userId: r.userId, bookId: r.bookId, userName: r.user.name, title: r.book.title, expiresAt: iso(r.expiresAt) }));
}
