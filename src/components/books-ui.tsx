"use client";
import { useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { BookDTO } from "@/server/services/books";
import type { RoleKey } from "@/lib/constants";
import { api } from "@/lib/api-client";
import { Cover, Empty } from "./ui";
import { ConfirmModal, Modal } from "./modal";
import { useRun } from "./use-run";

export type Extra = { why: string; pc: number };
const COPY_LABEL: Record<string, string> = { AVAILABLE: "Disponible", RESERVED: "Réservé", LOANED: "Prêté", RETIRED: "Retiré" };

function BookForm({ book, categories, onClose }: { book: BookDTO | null; categories: string[]; onClose: () => void }) {
  const { busy, run } = useRun();
  const [f, setF] = useState({ title: book?.title ?? "", author: book?.author ?? "", category: book?.category ?? "", isbn: book?.isbn ?? "", n: book ? 0 : 1 });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: k === "n" ? Number(e.target.value) : e.target.value });
  const label = book ? "Exemplaires à ajouter" : "Nombre d’exemplaires";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const base = { title: f.title, author: f.author, category: f.category, isbn: f.isbn || undefined };
    run(
      () => (book ? api("PATCH", `/api/books/${book.id}`, { ...base, addCopies: f.n }) : api("POST", "/api/books", { ...base, copies: f.n })),
      "Livre enregistré.",
      onClose,
    );
  }

  return (
    <form onSubmit={submit}>
      <h3>{book ? "Modifier" : "Ajouter"} un livre</h3>
      <div className="g">
        <input placeholder="Titre" aria-label="Titre" value={f.title} onChange={set("title")} required />
        <input placeholder="Auteur" aria-label="Auteur" value={f.author} onChange={set("author")} required />
        <input placeholder="Catégorie" aria-label="Catégorie" list="cats" value={f.category} onChange={set("category")} required />
        <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        <input placeholder="ISBN" aria-label="ISBN" value={f.isbn} onChange={set("isbn")} />
        <label className="mu mu2" htmlFor="bn" style={{ marginBottom: -8 }}>{label}</label>
        <input id="bn" type="number" min={book ? 0 : 1} max={10} value={f.n} onChange={set("n")} />
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="bt s" onClick={onClose}>Annuler</button>
          <button className="bt" disabled={busy}>Enregistrer</button>
        </div>
      </div>
    </form>
  );
}

function BookDetail({ book, role, onClose, onEdit }: { book: BookDTO; role: RoleKey; onClose: () => void; onEdit: () => void }) {
  const { busy, run } = useRun();
  const [confirming, setConfirming] = useState(false);
  const staff = role !== "STUDENT";
  const a = book.available;

  return (
    <>
      <div style={{ display: "flex", gap: 14 }}>
        <div style={{ width: 140, flex: "none" }}><Cover title={book.title} category={book.category} /></div>
        <div>
          <h3 style={{ margin: "0 0 6px" }}>{book.title}</h3>
          <div className="mu">{book.author}</div>
          <p><span className="bg">{book.category}</span></p>
          <p className="mu">ISBN {book.isbn}<br />{book.total} exemplaire(s) au total</p>
          <b className={a ? "ok" : "ko"}>{a ? `${a} disponible(s)` : "Indisponible"}</b>
        </div>
      </div>
      {staff && book.copies.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary className="mu" style={{ cursor: "pointer" }}>Exemplaires ({book.copies.length})</summary>
          {book.copies.map((c) => (
            <div key={c.id} className="row" style={{ justifyContent: "space-between", margin: "6px 0", fontSize: 12 }}>
              <span>{c.inventoryCode}</span>
              <span className="mu">{COPY_LABEL[c.status] ?? c.status}</span>
              {c.status === "AVAILABLE" ? (
                <button className="bt s sm" disabled={busy} style={{ flex: "none" }}
                  onClick={() => run(() => api("POST", `/api/copies/${c.id}/retire`), "Exemplaire retiré.")}>Retirer</button>
              ) : <span style={{ flex: "none", width: 60 }} />}
            </div>
          ))}
        </details>
      )}
      <div className="row" style={{ marginTop: 16, justifyContent: "flex-end" }}>
        {staff ? (
          <>
            <button className="bt s" onClick={onEdit}>Modifier</button>
            <button className="bt d" onClick={() => setConfirming(true)}>Supprimer</button>
          </>
        ) : (
          <button className="bt" disabled={!a || busy} onClick={() => run(() => api("POST", "/api/reservations", { bookId: book.id }), "Réservation enregistrée.", onClose)}>
            Réserver un exemplaire
          </button>
        )}
        <button className="bt s" onClick={onClose}>Fermer</button>
      </div>
      <ConfirmModal
        open={confirming}
        message="Supprimer ce livre ? Il sera archivé et retiré du catalogue ; l’historique des prêts est conservé."
        confirmLabel="Supprimer"
        busy={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={() => run(() => api("DELETE", `/api/books/${book.id}`), "Livre supprimé.", () => { setConfirming(false); onClose(); })}
      />
    </>
  );
}

export function BookGrid({ books, role, categories, extra }: { books: BookDTO[]; role: RoleKey; categories: string[]; extra?: Record<number, Extra> }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [editing, setEditing] = useState<BookDTO | null>(null);
  const open = books.find((b) => b.id === openId) ?? null;

  if (!books.length) return <Empty>Aucun livre ne correspond à votre recherche.</Empty>;
  return (
    <>
      <div className="bs">
        {books.map((b) => {
          const x = extra?.[b.id];
          return (
            <button key={b.id} className="bc" onClick={() => setOpenId(b.id)}>
              <Cover title={b.title} category={b.category} />
              <div className="bi">
                <b>{b.title}</b>
                <span>{b.author}</span>
                <em className={b.available ? "ok" : "ko"}>{b.available ? `${b.available} disponible${b.available > 1 ? "s" : ""}` : "Indisponible"}</em>
                {x && (
                  <>
                    <span style={{ fontSize: 11, marginTop: 4 }}>{x.why}</span>
                    <div className="sc"><i style={{ width: `${x.pc}%` }} /></div>
                    <span className="mu2">Pertinence {x.pc} %</span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
      <Modal open={!!open && !editing} onClose={() => setOpenId(null)}>
        {open && <BookDetail book={open} role={role} onClose={() => setOpenId(null)} onEdit={() => setEditing(open)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)}>
        {editing && <BookForm book={editing} categories={categories} onClose={() => { setEditing(null); setOpenId(null); }} />}
      </Modal>
    </>
  );
}

export function CatalogueFilters({ categories, canAdd }: { categories: string[]; canAdd: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [adding, setAdding] = useState(false);
  const first = useRef(true);

  const update = (patch: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) (v ? p.set(k, v) : p.delete(k));
    router.replace(`${pathname}?${p.toString()}`);
  };

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => update({ q }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <input placeholder="Rechercher titre, auteur, ISBN…" aria-label="Recherche" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 3 }} />
        <select aria-label="Catégorie" value={sp.get("c") ?? ""} onChange={(e) => update({ c: e.target.value })}>
          <option value="">Toutes catégories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label style={{ flex: "none" }}>
          <input type="checkbox" style={{ width: "auto" }} checked={sp.get("a") === "1"} onChange={(e) => update({ a: e.target.checked ? "1" : "" })} /> Disponibles
        </label>
        {canAdd && <button className="bt" style={{ flex: "none" }} onClick={() => setAdding(true)}>+ Ajouter</button>}
      </div>
      <Modal open={adding} onClose={() => setAdding(false)}>
        <BookForm book={null} categories={categories} onClose={() => setAdding(false)} />
      </Modal>
    </>
  );
}
