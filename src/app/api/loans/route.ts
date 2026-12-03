import { z } from "zod";
import { prisma } from "@/lib/db";
import { iso } from "@/lib/dates";
import { api, parseBody } from "@/server/http";
import { createLoan } from "@/server/services/circulation";

const schema = z.object({ userId: z.coerce.number().int().positive(), bookId: z.coerce.number().int().positive() });

export const GET = api([], async ({ user }) => {
  const staff = user.role !== "STUDENT";
  const loans = await prisma.loan.findMany({
    where: staff ? { returnedAt: null } : { userId: user.id },
    include: { book: { select: { title: true } }, user: { select: { name: true } } },
    orderBy: [{ borrowedAt: "desc" }, { id: "desc" }],
  });
  return loans.map((l) => ({
    id: l.id,
    title: l.book.title,
    user: staff ? l.user.name : undefined,
    borrowedAt: iso(l.borrowedAt),
    dueAt: iso(l.dueAt),
    returnedAt: l.returnedAt ? iso(l.returnedAt) : null,
  }));
});

export const POST = api(["LIBRARIAN", "ADMIN"], async ({ req, user }) => createLoan(user, await parseBody(req, schema)));
