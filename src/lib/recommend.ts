// Port exact de l'algorithme du prototype (audit §3), sans dépendance : testable seul.
export interface RecBook {
  id: number;
  title: string;
  author: string;
  category: string;
  available: number;
}
export interface RecLoan {
  userId: number;
  bookId: number;
  returned: boolean;
}
export interface Recommendation {
  bookId: number;
  title: string;
  score: number;
  pertinence: number;
  why: string;
}

/**
 * score = cat[c]/tot*50 + (même auteur ? 25 : 0) + min(co,3)*8 + min(pop,5)*2
 * Égalités : ordre croissant d'id (identique au prototype, pour la parité avec le golden JSON).
 * "pertinence" est un indice de proximité, jamais une probabilité.
 */
export function recommend(
  userId: number,
  books: RecBook[],
  loans: RecLoan[],
  limit = 4,
): Recommendation[] {
  const byId = new Map(books.map((b) => [b.id, b]));
  const mine = loans.filter((l) => l.userId === userId);
  const seen = new Set(mine.map((l) => l.bookId));
  const cat: Record<string, number> = {};
  const cn: Record<string, number> = {};
  const au: Record<string, string> = {};
  const pop: Record<number, number> = {};
  const co: Record<number, number> = {};

  for (const l of mine) {
    const b = byId.get(l.bookId);
    if (!b) continue;
    cat[b.category] = (cat[b.category] || 0) + (l.returned ? 1 : 1.5);
    cn[b.category] = (cn[b.category] || 0) + 1;
    au[b.author] = b.title;
  }
  for (const l of loans) pop[l.bookId] = (pop[l.bookId] || 0) + 1;

  const peers = new Set(loans.filter((l) => l.userId !== userId && seen.has(l.bookId)).map((l) => l.userId));
  for (const l of loans) {
    if (peers.has(l.userId) && !seen.has(l.bookId)) co[l.bookId] = (co[l.bookId] || 0) + 1;
  }
  const tot = Math.max(1, mine.length);

  return books
    .filter((b) => !seen.has(b.id) && b.available > 0)
    .map((b) => {
      const f = cat[b.category] || 0;
      const sameAuthor = au[b.author];
      const c = co[b.id] || 0;
      const p = pop[b.id] || 0;
      const s = (f / tot) * 50 + (sameAuthor ? 25 : 0) + Math.min(c, 3) * 8 + Math.min(p, 5) * 2;
      const why: string[] = [];
      if (f) why.push(`${Math.round(((cn[b.category] || 0) / tot) * 100)} % de vos emprunts sont en ${b.category}`);
      if (sameAuthor) why.push(`même auteur que « ${sameAuthor} »`);
      if (c) why.push(`${c} lecteur${c > 1 ? "s" : ""} aux goûts proches l’${c > 1 ? "ont" : "a"} emprunté`);
      if (!why.length) why.push(`populaire (${p} emprunt${p > 1 ? "s" : ""})`);
      return { id: b.id, title: b.title, s, why: why.join(" · "), pc: Math.min(99, Math.round(s)) };
    })
    .sort((x, y) => y.s - x.s || x.id - y.id)
    .slice(0, limit)
    .map((r) => ({ bookId: r.id, title: r.title, score: r.s, pertinence: r.pc, why: r.why }));
}
