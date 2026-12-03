# BiblioSmart: Source Audit and Architecture Decisions

Source audited: `BiblioSmart – Gestion de bibliothèque.html` (128 lines, ~30 KB, vanilla JS, localStorage key `bibliosmart_v2`) plus the demo guide. Everything below was read from the code, not only from the guide.
Status: audit only. Nothing in this file has been built or tested.

## 1. Roles, screens, navigation

| Role (code → label) | Screens |
|---|---|
| `etudiant` → Étudiant | Mon espace (dash), Catalogue, Historique |
| `biblio` → Bibliothécaire | Tableau de bord, Catalogue (+edit), Prêts & retours, Réservations |
| `admin` → Administrateur | Tableau de bord, Utilisateurs, Catalogue (+edit) |

Shared: login page (3 demo cards + orange "non sécurisé" notice), notifications modal (🔔 with unread badge), book detail modal, book form modal, confirm modal, toasts, mobile burger menu (≤800px), light/dark via `prefers-color-scheme`.
Note: "staff" = any non-student. Admin therefore also edits/deletes books.

## 2. Business rules AS IMPLEMENTED

- Loan: 14 days, max 5 active, no duplicate active loan of same book per student. Only staff create loans. If student holds a reservation for that book, its copy is used (reservation consumed); otherwise any `dispo` copy.
- Reservation: students only; blocked if student has the book on loan, already reserved it (extra rule, not in brief: keep it, enforce with `@@unique([userId, bookId])`), or has 3 reservations. Needs a `dispo` copy; holds that exact copy; expires in 3 days.
- Expiry: only checked when app opens/renders → copy freed + notification.
- Return: staff only, idempotent guard ("Retour déjà enregistré"), copy back to `dispo`, notification.
- Cancel reservation: student only own; staff any.
- Overdue: `due < today`; one notification per loan (flag `nt`). Badges: Rendu / En retard · N j / Échéance proche (due ≤ today+3) / En cours.
- Book delete: staff; refused if active loan or any reservation; cascades copies; old loans show "Livre supprimé".
- Book edit: can only ADD copies (0–10), never remove. Create: 1–10 copies, default ISBN `978-9973-<id>`.
- User admin: admin only; email unique; cannot change own role; cannot demote the last admin; cannot delete self; cannot delete user with active loans; deleting frees their reservations.
- Copy status is derived (`repair()`): loaned > reserved > available.

## 3. Recommendation algorithm (port exactly; add golden tests)

For student U: `mine` = U's loans; `seen` = their book ids.
- Category weight `cat[c]` += 1 per returned loan, 1.5 per active loan; `cn[c]` = plain count; `tot = max(1, mine.length)`.
- `peers` = other users who borrowed any book in `seen`; `co[b]` = number of peer loans of book b not in `seen`.
- `pop[b]` = total loans of b.
- Candidates: books not in `seen` with ≥1 available copy.
- `score = cat[c]/tot*50 + (sameAuthor?25:0) + min(co,3)*8 + min(pop,5)*2`
- Display `pc = min(99, round(score))`. Label it "Pertinence", never a probability.
- Top 4, sorted by score desc (tie order is currently unspecified → define deterministic tiebreak: popularity, then title).
- Explanation parts joined by " · ": `N % de vos emprunts sont en <cat>` (uses cn/tot, not the weighted value), `même auteur que « <title> »`, `N lecteur(s) aux goûts proches l’a/ont emprunté`; fallback `populaire (N emprunt(s))`.
- Dead code `recosOld` should not be ported.

## 4. Statistics

- Student KPIs: Emprunts actifs, En retard, Réservations, Livres lus (returned loans).
- Librarian KPIs: Livres au catalogue, Emprunts actifs, En retard, Exemplaires disponibles; 6 latest operations; top-5 popular.
- Admin KPIs: Utilisateurs, Livres, Emprunts (total), En retard; loans per category; loans per week for 6 weeks (windows `[-7i-6, -7i]`); top-5 popular.

## 5. Seed data (to reproduce)

6 users: Amine Ben Salah (etudiant@univ.tn), Yasmine Trabelsi, Omar Gharbi, Salma Jaziri (students), Mme Karray (biblio@univ.tn), Karim Mansour (admin@univ.tn).
25 books in 5 categories (Informatique 7, Sciences 5, Littérature 6, Histoire 4, Économie 3), titles/authors in the source `B` array. Book i has `1 + i%3` copies. ISBN `978-9973-(1000+37i)`. ~25 historical loans and 2 reservations are defined by the `L(...)` / `R(...)` calls, with dates relative to today. Welcome notification for user 1. The guide's figures (Amine: 2 active, 1 late, 4 read; 3 overdue overall) should be verified against the seed once built.

## 6. Defects and gaps to FIX (do not port as-is)

1. Auth is fake: any known email + password `demo`. Replace with real auth. Created users have no credentials → need invite/temporary-password flow.
2. Deleting a book or user loses history ("Livre supprimé", "?"). Use soft-delete/archive + `onDelete: Restrict` on loans.
3. No copy retirement/lost/damaged state; brief requires copy management.
4. No concurrency protection; brief requires transactions and locks.
5. Dates use `toISOString()` (UTC) → off-by-one near midnight. Use date-only values with a configured business timezone.
6. Expiry/overdue only on page open → add scheduled job plus lazy check on reads.
7. Search matches over concatenated `title+author+isbn` (can match across fields); search per field.
8. Last-admin rule only on demotion; enforce on delete too, server-side.
9. Admin can create other admins freely; no audit log (optional).
10. Charts are CSS bars; brief wants Recharts.

## 7. Visual identity to preserve

Font Plus Jakarta Sans. Tokens: bg `#f4f6fb`, navy `#0f1b4d`, accent `#2563eb`, cyan `#06b6d4`, red `#dc2626`, green `#059669`, amber `#d97706`; dark: bg `#0b1020`, surface `#141b34`. Sidebar gradient `#0f1b4d→#1e2a78`, 236px. Book covers: hue from title hash, gradient, monogram. KPI cards with gradient left bar (red when late > 0). Badges are pill-shaped. All UI strings French.

## 8. Proposed architecture (decisions for Claude Code to confirm)

- Next.js App Router + TS, Tailwind, shadcn/ui, Recharts, Lucide. Prisma + PostgreSQL. Zod.
- Auth: Auth.js (credentials) with argon2/bcrypt, DB-backed or JWT sessions in httpOnly cookies; `getSession()` + `requireRole()` helper used in every Server Action/route handler; middleware only as a first filter.
- Schema: `User(role enum, passwordHash, deletedAt)`, `Author`, `Category`, `Book(isbn unique, deletedAt)`, `BookAuthor` (or single author FK to start), `BookCopy(status enum AVAILABLE|RESERVED|LOANED|RETIRED, inventoryCode unique)`, `Loan(userId, copyId, bookId, borrowedAt, dueAt, returnedAt, overdueNotifiedAt)`, `Reservation(userId, bookId, copyId, expiresAt, status)`, `Notification(userId, message, readAt, type)`. Loans keep user/book/copy with `Restrict` (no cascade). Partial unique indexes via raw SQL: one active loan per (user, book); one active loan or reservation per copy; `@@unique` on active reservation per (user, book).
- Concurrency: every borrow/reserve/convert/return runs in `prisma.$transaction` with `SELECT … FOR UPDATE SKIP LOCKED` on the candidate copy; return uses conditional `updateMany where returnedAt is null` and checks count. Count-limits (3 reservations, 5 loans) checked inside the transaction under a per-user advisory lock.
- Services layer in `src/server/services/*` (pure, unit-testable); Server Actions are thin wrappers with Zod + authz.
- Tests: Vitest (unit + integration on a real test Postgres), concurrent-request tests (`Promise.all` on the same last copy), authz matrix tests, Playwright for the three roles.

## 9. Phases and acceptance gates

1. Scaffold + Postgres + Prisma migration + seed. Gate: `prisma migrate deploy` and seed succeed; seed numbers match section 5.
2. Auth + RBAC. Gate: authz tests pass; hidden UI never the only protection.
3. Services + business-rule and concurrency tests. Gate: 20 parallel reserve/borrow calls on 1 copy → exactly 1 succeeds.
4. Student, librarian, admin UIs. Gate: Playwright happy paths per role.
5. Recommendations with golden tests against the prototype's outputs for the seeded students.
6. README, `.env.example`, deployment doc. Report only tests that were actually run, with the command and the result.
