import { requirePage } from "@/lib/session";
import { UsersAdmin } from "@/components/users-admin";
import { listUsers } from "@/server/services/users";

export default async function UsersPage() {
  const me = await requirePage(["ADMIN"]);
  return <UsersAdmin users={await listUsers()} meId={me.id} />;
}
