import { z } from "zod";
import { api, parseBody } from "@/server/http";
import { createReservation } from "@/server/services/circulation";
import { activeReservationsList } from "@/server/services/stats";
import { prisma } from "@/lib/db";
import { iso } from "@/lib/dates";

const schema = z.object({ bookId: z.coerce.number().int().positive() });

export const GET = api([], async ({ user }) => {
  if (user.role !== "STUDENT") return activeReservationsList();
  const rows = await prisma.reservation.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: { book: { select: { title: true } } },
  });
  return rows.map((r) => ({ id: r.id, title: r.book.title, expiresAt: iso(r.expiresAt) }));
});

export const POST = api(["STUDENT"], async ({ req, user }) => createReservation(user, (await parseBody(req, schema)).bookId));
