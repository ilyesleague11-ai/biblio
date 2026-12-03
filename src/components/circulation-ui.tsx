"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import { fmtFr } from "@/lib/dates";
import type { LoanStatus } from "@/lib/loan-status";
import { Empty, StatusBadge } from "./ui";
import { useRun } from "./use-run";

export interface DeskLoan { id: number; userName: string; title: string; dueAt: string; status: LoanStatus }

export function LoanDesk({
  students, books, loanKeys, resKeys, loans,
}: {
  students: { id: number; name: string }[];
  books: { id: number; title: string; available: number }[];
  loanKeys: string[];
  resKeys: string[];
  loans: DeskLoan[];
}) {
  const { busy, run } = useRun();
  const [uid, setUid] = useState(students[0]?.id ?? 0);
  const [bid, setBid] = useState<number | "">("");

  const options = useMemo(() => {
    const loaned = new Set(loanKeys);
    const reserved = new Set(resKeys);
    return books
      .filter((b) => !loaned.has(`${uid}:${b.id}`) && (b.available > 0 || reserved.has(`${uid}:${b.id}`)))
      .map((b) => ({ id: b.id, label: b.title + (reserved.has(`${uid}:${b.id}`) ? " (réservé)" : "") }));
  }, [uid, books, loanKeys, resKeys]);
  const chosen = options.some((o) => o.id === bid) ? bid : options[0]?.id ?? "";

  return (
    <>
      <div className="c">
        <h3>Enregistrer un emprunt</h3>
        <div className="row">
          <select aria-label="Étudiant" value={uid} onChange={(e) => setUid(Number(e.target.value))}>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select aria-label="Livre" value={chosen} onChange={(e) => setBid(Number(e.target.value))}>
            {options.length ? options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>) : <option value="">Aucun livre empruntable</option>}
          </select>
          <button className="bt" style={{ flex: "none" }} disabled={busy || !chosen}
            onClick={() => run(() => api("POST", "/api/loans", { userId: uid, bookId: chosen }), "Emprunt enregistré.")}>
            Emprunter (14 jours)
          </button>
        </div>
      </div>
      <div className="c" style={{ marginTop: 14 }}>
        <h3>Emprunts en cours</h3>
        {loans.length ? (
          <table>
            <thead><tr><th>Étudiant</th><th>Livre</th><th>Échéance</th><th>Statut</th><th /></tr></thead>
            <tbody>
              {loans.map((l) => (
                <tr key={l.id}>
                  <td>{l.userName}</td><td>{l.title}</td><td>{fmtFr(l.dueAt)}</td><td><StatusBadge s={l.status} /></td>
                  <td><button className="bt sm" disabled={busy} onClick={() => run(() => api("POST", `/api/loans/${l.id}/return`), "Retour enregistré.")}>Enregistrer le retour</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty />}
      </div>
    </>
  );
}

export function ReservationsTable({ rows }: { rows: { id: number; userName: string; title: string; expiresAt: string }[] }) {
  const { busy, run } = useRun();
  return (
    <div className="c">
      <h3>Réservations d’exemplaires</h3>
      {rows.length ? (
        <table>
          <thead><tr><th>Étudiant</th><th>Livre</th><th>Expire le</th><th /><th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.userName}</td><td>{r.title}</td><td>{fmtFr(r.expiresAt)}</td>
                <td><button className="bt sm" disabled={busy} onClick={() => run(() => api("POST", `/api/reservations/${r.id}/convert`), "Emprunt enregistré.")}>Convertir en prêt</button></td>
                <td><button className="bt s sm" disabled={busy} onClick={() => run(() => api("DELETE", `/api/reservations/${r.id}`), "Réservation annulée.")}>Annuler</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <Empty />}
    </div>
  );
}

export function CancelReservationButton({ id }: { id: number }) {
  const { busy, run } = useRun();
  return <button className="bt s sm" disabled={busy} onClick={() => run(() => api("DELETE", `/api/reservations/${id}`), "Réservation annulée.")}>Annuler</button>;
}
