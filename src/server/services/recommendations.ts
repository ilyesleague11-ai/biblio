import { prisma } from "@/lib/db";
import { recommend } from "@/lib/recommend";
import type { BookDTO } from "./books";

export async function recommendationsFor(userId: number) {
  const [books, loans] = await Promise.all([
    prisma.book.findMany({
      include: { category: true, copies: { select: { status: true } } },
      orderBy: { id: "asc" },
    }),
    prisma.loan.findMany({ select: { userId: true, bookId: true, returnedAt: true } }),
  ]);
  const rb = books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category.name,
    // Livres archivés : jamais proposés, mais gardés pour classer l'historique.
    available: b.deletedAt ? 0 : b.copies.filter((c) => c.status === "AVAILABLE").length,
  }));
  const recs = recommend(
    userId,
    rb,
    loans.map((l) => ({ userId: l.userId, bookId: l.bookId, returned: !!l.returnedAt })),
  );
  const byId = new Map(books.map((b) => [b.id, b]));
  return recs.map((r) => {
    const b = byId.get(r.bookId)!;
    const live = b.copies.filter((c) => c.status !== "RETIRED").length;
    const book: BookDTO = {
      id: b.id,
      title: b.title,
      author: b.author,
      category: b.category.name,
      isbn: b.isbn,
      total: live,
      available: rb.find((x) => x.id === b.id)!.available,
      copies: [],
    };
    return { ...r, book };
  });
}
