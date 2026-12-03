import { requirePage } from "@/lib/session";
import { ReservationsTable } from "@/components/circulation-ui";
import { activeReservationsList } from "@/server/services/stats";

export default async function ReservationsPage() {
  await requirePage(["LIBRARIAN", "ADMIN"]);
  const rows = await activeReservationsList();
  return <ReservationsTable rows={rows} />;
}
