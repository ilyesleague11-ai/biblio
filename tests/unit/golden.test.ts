import { describe, expect, it } from "vitest";
import golden from "../../prisma/seed-data/prototype-golden.json";
import { recommend, type RecBook, type RecLoan } from "@/lib/recommend";
import { weeklyBuckets } from "@/lib/weekly";
import { loanStatus } from "@/lib/loan-status";
import { addDays, daysBetween, fmtFr, todayStr } from "@/lib/dates";

const today = golden.generatedOn;
const activeLoans = golden.loans.filter((l) => !l.ret);
const reservedByBook = new Map<number, number>();
golden.reservations.forEach((r) => reservedByBook.set(r.b, (reservedByBook.get(r.b) ?? 0) + 1));
const activeByBook = new Map<number, number>();
activeLoans.forEach((l) => activeByBook.set(l.b, (activeByBook.get(l.b) ?? 0) + 1));

const books: RecBook[] = golden.books.map((b) => ({
  id: b.id,
  title: b.t,
  author: b.a,
  category: b.c,
  available: b.copies - (activeByBook.get(b.id) ?? 0) - (reservedByBook.get(b.id) ?? 0),
}));
const loans: RecLoan[] = golden.loans.map((l) => ({ userId: l.u, bookId: l.b, returned: !!l.ret }));

describe("jeu de données golden", () => {
  it("les effectifs correspondent au prototype", () => {
    expect(golden.users).toHaveLength(6);
    expect(golden.books).toHaveLength(25);
    expect(golden.books.reduce((n, b) => n + b.copies, 0)).toBe(49);
    expect(golden.loans).toHaveLength(23);
    expect(activeLoans).toHaveLength(7);
    expect(golden.reservations).toHaveLength(2);
  });

  it("exemplaires disponibles = 40 (49 - 7 prêtés - 2 réservés)", () => {
    expect(books.reduce((n, b) => n + b.available, 0)).toBe(golden.copyStatus.dispo);
  });

  it("retards : 3 prêts actifs avec échéance dépassée", () => {
    const late = activeLoans.filter((l) => l.due < today);
    expect(late).toHaveLength(golden.admin.overdue);
  });
});

describe("recommandations (parité exacte avec le prototype)", () => {
  for (const [email, expected] of Object.entries(golden.student)) {
    it(`reproduit les 4 recommandations de ${email}`, () => {
      const user = golden.users.find((u) => u.e === email)!;
      const got = recommend(user.id, books, loans);
      expect(got).toEqual(expected.recommendations);
    });
  }
});

describe("statistiques", () => {
  it("emprunts par semaine (6 fenêtres)", () => {
    const got = weeklyBuckets(golden.loans.map((l) => l.out), today);
    expect(got).toEqual(golden.admin.loansPerWeek_oldestFirst);
  });

  it("KPI étudiants", () => {
    for (const [email, s] of Object.entries(golden.student)) {
      const u = golden.users.find((x) => x.e === email)!;
      const ls = golden.loans.filter((l) => l.u === u.id);
      const act = ls.filter((l) => !l.ret);
      expect(act).toHaveLength(s.activeLoans);
      expect(act.filter((l) => l.due < today)).toHaveLength(s.overdue);
      expect(ls.filter((l) => l.ret)).toHaveLength(s.booksRead);
    }
  });
});

describe("dates et statuts", () => {
  it("addDays / daysBetween / format français", () => {
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
    expect(daysBetween("2026-11-22", "2026-11-28")).toBe(6);
    expect(fmtFr("2026-11-28")).toBe("28/11/2026");
  });

  it("todayStr respecte le fuseau métier (pas de décalage UTC)", () => {
    // 23:30 UTC le 28/11 = 00:30 le 29/11 à Tunis (UTC+1)
    expect(todayStr(new Date("2026-11-28T23:30:00Z"))).toBe("2026-11-29");
  });

  it("badges de prêt", () => {
    expect(loanStatus({ dueAt: "2026-11-30", returnedAt: "2026-11-24" }, today).kind).toBe("returned");
    expect(loanStatus({ dueAt: "2026-11-22", returnedAt: null }, today)).toEqual({ kind: "overdue", label: "En retard · 6 j" });
    expect(loanStatus({ dueAt: "2026-11-30", returnedAt: null }, today).kind).toBe("soon");
    expect(loanStatus({ dueAt: "2026-12-09", returnedAt: null }, today).kind).toBe("active");
  });
});
