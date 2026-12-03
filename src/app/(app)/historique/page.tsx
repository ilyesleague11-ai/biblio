import { requirePage } from "@/lib/session";
import { fmtFr } from "@/lib/dates";
import { Empty, StatusBadge } from "@/components/ui";
import { studentHistory } from "@/server/services/stats";

export default async function HistoryPage() {
  const user = await requirePage(["STUDENT"]);
  const rows = await studentHistory(user.id);
  return (
    <div className="c">
      <h3>Historique d’emprunts</h3>
      {rows.length ? (
        <table>
          <thead><tr><th>Livre</th><th>Emprunté</th><th>Échéance</th><th>Rendu</th><th>Statut</th></tr></thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td>{l.title}</td><td>{fmtFr(l.borrowedAt)}</td><td>{fmtFr(l.dueAt)}</td>
                <td>{l.returnedAt ? fmtFr(l.returnedAt) : "–"}</td><td><StatusBadge s={l.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty />}
    </div>
  );
}
