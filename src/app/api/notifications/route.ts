import { api } from "@/server/http";
import { listNotifications, markAllRead } from "@/server/services/notifications";

export const GET = api([], async ({ user }) => listNotifications(user.id));
export const POST = api([], async ({ user }) => markAllRead(user.id));
