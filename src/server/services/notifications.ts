import { prisma } from "@/lib/db";
import { iso } from "@/lib/dates";
import type { Tx } from "./types";

export async function notify(tx: Tx, userId: number, message: string, type = "INFO") {
  await tx.notification.create({ data: { userId, message, type } });
}

export async function listNotifications(userId: number, limit = 12) {
  const rows = await prisma.notification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.map((n) => ({ id: n.id, message: n.message, date: iso(n.createdAt), read: !!n.readAt }));
}

export const unreadCount = (userId: number) => prisma.notification.count({ where: { userId, readAt: null } });

export async function markAllRead(userId: number) {
  await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
