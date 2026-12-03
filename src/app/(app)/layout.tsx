import { requirePage } from "@/lib/session";
import { maintenanceThrottled } from "@/server/services/maintenance";
import { unreadCount } from "@/server/services/notifications";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  await maintenanceThrottled();
  const unread = await unreadCount(user.id);
  return (
    <AppShell user={{ name: user.name, role: user.role }} unread={unread}>
      {children}
    </AppShell>
  );
}
