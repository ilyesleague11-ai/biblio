import { requirePage } from "@/lib/session";
import { fmtFr } from "@/lib/dates";
import { Bars, Empty, Kpi, StatusBadge } from "@/components/ui";
import { BookGrid } from "@/components/books-ui";
import { CancelReservationButton } from "@/components/circulation-ui";
import { AdminCharts } from "@/components/admin-charts";
import { listCategories } from "@/server/services/books";
import { adminDashboard, librarianDashboard, studentDashboard } from "@/server/services/stats";

export default async function Dashboard() {
  const user = await requirePage();
  if (user.role === "ADMIN") return <AdminView />;
  if (user.role === "LIBRARIAN") return <LibrarianView />;
  return <StudentView userId={user.id} />;
}

async function StudentView({ userId }: { userId: number }) {
  const [d, categories] = await Promise.all([studentDashboard(userId), listCategories()]);
  const extra = Object.fromEntries(d.recos.map((r) => [r.bookId, { why: r.why, pc: r.pertinence }]));
  return (
    <>
      <div className="g k4">
        <Kpi label="Emprunts actifs" value={d.kpis.active} />
        <Kpi label="En retard" value={d.kpis.overdue} warn />
        <Kpi label="Réservations" value={d.kpis.reservations} />
        <Kpi label="Livres lus" value={d.kpis.read} />
      </div>
      <div className="g k2" style={{ marginTop: 14 }}>
        <div className="c">
          <h3>Mes emprunts en cours</h3>
          {d.activeLoans.length ? (
            <table>
              <thead><tr><th>Livre</th><th>Retour prévu</th><th>Statut</th></tr></thead>
              <tbody>{d.activeLoans.map((l) => <tr key={l.id}><td>{l.title}</td><td>{fmtFr(l.dueAt)}</td><td><StatusBadge s={l.status} /></td></tr>)}</tbody>
            </table>
          ) : <Empty />}
        </div>
        <div className="c">
          <h3>Mes réservations</h3>
          {d.reservations.length ? (
            <table>
              <thead><tr><th>Livre</th><th>Expire le</th><th /></tr></thead>
              <tbody>{d.reservations.map((r) => <tr key={r.id}><td>{r.title}</td><td>{fmtFr(r.expiresAt)}</td><td><CancelReservationButton id={r.id} /></td></tr>)}</tbody>
            </table>
          ) : <Empty />}
        </div>
      </div>
      <div className="c" style={{ marginTop: 14 }}>
        <h3>Recommandé pour vous</h3>
        <p className="mu mu2" style={{ margin: "-6px 0 12px" }}>
          Calculé à partir de vos emprunts : catégories préférées, auteurs déjà lus et lecteurs aux goûts proches. Seuls les livres disponibles sont proposés.
        </p>
        {d.recos.length ? (
          <BookGrid books={d.recos.map((r) => r.book)} role="STUDENT" categories={categories} extra={extra} />
        ) : <Empty>Empruntez quelques livres pour recevoir des suggestions.</Empty>}
      </div>
      <div className="c" style={{ marginTop: 14 }}>
        <h3>Notifications récentes</h3>
        {d.notes.length ? d.notes.map((n) => <p key={n.id} style={{ margin: "6px 0" }}>{n.message} <span className="mu">· {fmtFr(n.date)}</span></p>) : <Empty>Aucune notification.</Empty>}
      </div>
    </>
  );
}

async function LibrarianView() {
  const d = await librarianDashboard();
  return (
    <>
      <div className="g k4">
        <Kpi label="Livres au catalogue" value={d.kpis.books} />
        <Kpi label="Emprunts actifs" value={d.kpis.active} />
        <Kpi label="En retard" value={d.kpis.overdue} warn />
        <Kpi label="Exemplaires disponibles" value={d.kpis.available} />
      </div>
      <div className="g k2" style={{ marginTop: 14 }}>
        <div className="c">
          <h3>Opérations récentes</h3>
          {d.recent.length ? (
            <table>
              <thead><tr><th>Date</th><th>Opération</th><th>Livre</th></tr></thead>
              <tbody>{d.recent.map((o) => <tr key={o.id}><td>{fmtFr(o.date)}</td><td>{o.kind} · {o.user}</td><td>{o.title}</td></tr>)}</tbody>
            </table>
          ) : <Empty />}
        </div>
        <div className="c"><h3>Livres populaires</h3><Bars rows={d.popular} /></div>
      </div>
    </>
  );
}

async function AdminView() {
  const d = await adminDashboard();
  return (
    <>
      <div className="g k4">
        <Kpi label="Utilisateurs" value={d.kpis.users} />
        <Kpi label="Livres" value={d.kpis.books} />
        <Kpi label="Emprunts (total)" value={d.kpis.loansTotal} />
        <Kpi label="En retard" value={d.kpis.overdue} warn />
      </div>
      <AdminCharts byCategory={d.byCategory} weeks={d.weeks} popular={d.popular} />
    </>
  );
}
