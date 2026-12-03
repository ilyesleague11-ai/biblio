import { requirePage } from "@/lib/session";
import { prisma } from "@/lib/db";
import { LoanDesk } from "@/components/circulation-ui";
import { activeLoansForDesk, activeReservationsList } from "@/server/services/stats";

export default async function LoansPage() {
  await requirePage(["LIBRARIAN", "ADMIN"]);
  const [students, books, loans, reservations] = await Promise.all([
    prisma.user.findMany({ where: { role: "STUDENT", deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.book.findMany({
      where: { deletedAt: null },
      orderBy: { title: "asc" },
      select: { id: true, title: true, copies: { where: { status: "AVAILABLE" }, select: { id: true } } },
    }),
    activeLoansForDesk(),
    activeReservationsList(),
  ]);
  return (
    <LoanDesk
      students={students}
      books={books.map((b) => ({ id: b.id, title: b.title, available: b.copies.length }))}
      loanKeys={loans.map((l) => `${l.userId}:${l.bookId}`)}
      resKeys={reservations.map((r) => `${r.userId}:${r.bookId}`)}
      loans={loans.map(({ id, userName, title, dueAt, status }) => ({ id, userName, title, dueAt, status }))}
    />
  );
}
