"use client";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { ROLE_LABEL, type RoleKey } from "@/lib/constants";
import { ConfirmModal, Modal } from "./modal";
import { useRun } from "./use-run";

type U = { id: number; name: string; email: string; role: RoleKey; mustChangePassword: boolean };
const ROLES = Object.entries(ROLE_LABEL) as [RoleKey, string][];

export function UsersAdmin({ users, meId }: { users: U[]; meId: number }) {
  const { busy, run } = useRun();
  const [f, setF] = useState({ name: "", email: "", role: "STUDENT" as RoleKey });
  const [toDelete, setToDelete] = useState<U | null>(null);
  const [temp, setTemp] = useState<{ who: string; pwd: string } | null>(null);

  return (
    <>
      <div className="c">
        <h3>Ajouter un utilisateur</h3>
        <form className="row" onSubmit={(e) => {
          e.preventDefault();
          run(() => api<{ temporaryPassword: string }>("POST", "/api/users", f), "Utilisateur créé.", (r) => {
            setTemp({ who: f.email, pwd: r.temporaryPassword });
            setF({ name: "", email: "", role: "STUDENT" });
          });
        }}>
          <input placeholder="Nom complet" aria-label="Nom complet" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          <input placeholder="E-mail" aria-label="E-mail" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <select aria-label="Rôle" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as RoleKey })}>
            {ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="bt" style={{ flex: "none" }} disabled={busy}>Créer</button>
        </form>
        <p className="mu mu2">Un mot de passe temporaire est généré ; l’utilisateur devra le changer à sa première connexion.</p>
      </div>
      <div className="c" style={{ marginTop: 14 }}>
        <h3>Gestion des utilisateurs</h3>
        <table>
          <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}{u.id === meId && <> <span className="bg">vous</span></>}</td>
                <td>{u.email}</td>
                <td>
                  <select aria-label={`Rôle de ${u.name}`} value={u.role} disabled={busy || u.id === meId}
                    onChange={(e) => run(() => api("PATCH", `/api/users/${u.id}`, { role: e.target.value }), "Rôle mis à jour.")}>
                    {ROLES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button className="bt s sm" disabled={busy} onClick={() => run(() => api<{ temporaryPassword: string }>("POST", `/api/users/${u.id}/reset-password`), "Mot de passe réinitialisé.", (r) => setTemp({ who: u.email, pwd: r.temporaryPassword }))}>Réinitialiser</button>{" "}
                  <button className="bt d sm" disabled={busy || u.id === meId} onClick={() => setToDelete(u)}>Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmModal open={!!toDelete} message={`Supprimer ${toDelete?.name ?? ""} ? Son historique de prêts est conservé.`} confirmLabel="Supprimer" busy={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && run(() => api("DELETE", `/api/users/${toDelete.id}`), "Utilisateur supprimé.", () => setToDelete(null))} />
      <Modal open={!!temp} onClose={() => setTemp(null)}>
        <h3>Mot de passe temporaire</h3>
        <p>Communiquez-le à <b>{temp?.who}</b> par un canal sûr. Il ne sera plus affiché.</p>
        <p><code style={{ fontSize: 16, userSelect: "all" }}>{temp?.pwd}</code></p>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="bt" onClick={() => setTemp(null)}>J’ai noté le mot de passe</button></div>
      </Modal>
    </>
  );
}
