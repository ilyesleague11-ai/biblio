"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api-client";
import { ROLE_LABEL, type RoleKey } from "@/lib/constants";
import { Modal } from "./modal";
import { Empty } from "./ui";
import { fmtFr } from "@/lib/dates";

const NAV: Record<RoleKey, [string, string, string][]> = {
  STUDENT: [["/", "Mon espace", "▦"], ["/catalogue", "Catalogue", "📚"], ["/historique", "Historique", "🕘"]],
  LIBRARIAN: [["/", "Tableau de bord", "▦"], ["/catalogue", "Catalogue", "📚"], ["/prets", "Prêts & retours", "⇄"], ["/reservations", "Réservations", "🔖"]],
  ADMIN: [["/", "Tableau de bord", "▦"], ["/utilisateurs", "Utilisateurs", "👥"], ["/catalogue", "Catalogue", "📚"]],
};

type Note = { id: number; message: string; date: string };

export function AppShell({
  user, unread, children,
}: { user: { name: string; role: RoleKey }; unread: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const nav = NAV[user.role];
  const cur = nav.find(([href]) => (href === "/" ? pathname === "/" : pathname.startsWith(href))) ?? nav[0];

  async function openNotes() {
    setNotes([]);
    try {
      setNotes(await api<Note[]>("GET", "/api/notifications"));
      await api("POST", "/api/notifications");
      router.refresh();
    } catch { /* l'erreur est sans gravité : la liste reste vide */ }
  }

  async function logout() {
    await api("POST", "/api/auth/logout");
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <aside className={`sb${open ? " o" : ""}`}>
        <h1><i>📚</i>BiblioSmart</h1>
        {nav.map(([href, label, icon]) => (
          <Link key={href} href={href} className={`nv${href === cur[0] ? " on" : ""}`} onClick={() => setOpen(false)}>
            <span>{icon}</span>{label}
          </Link>
        ))}
        <div style={{ marginTop: "auto", padding: "8px 10px", fontSize: 12 }}>
          <b style={{ color: "#fff" }}>{user.name}</b><br />{ROLE_LABEL[user.role]}<br />
          <Link href="/password" className="nv" style={{ padding: "8px 0" }}>🔑 Mot de passe</Link>
          <button className="nv" style={{ padding: "8px 0" }} onClick={logout}>↩ Déconnexion</button>
        </div>
      </aside>
      <main className="mn">
        <div className="tb">
          <div className="row" style={{ flex: "none", gap: 8 }}>
            <button className="bt s sm burger" aria-label="Menu" onClick={() => setOpen((o) => !o)}>☰</button>
            <h2>{cur[1]}</h2>
          </div>
          <button className="bt s" onClick={openNotes}>
            🔔 Notifications{unread > 0 && <> <span className="bg r">{unread}</span></>}
          </button>
        </div>
        {children}
      </main>
      <Modal open={notes !== null} onClose={() => setNotes(null)}>
        <h3>Notifications</h3>
        {notes && notes.length ? (
          notes.map((n) => (
            <p key={n.id} style={{ borderBottom: "1px solid var(--bd)", paddingBottom: 8 }}>
              {n.message}<br /><span className="mu">{fmtFr(n.date)}</span>
            </p>
          ))
        ) : (
          <Empty>Aucune notification.</Empty>
        )}
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
          <button className="bt s" onClick={() => setNotes(null)}>Fermer</button>
        </div>
      </Modal>
    </>
  );
}
