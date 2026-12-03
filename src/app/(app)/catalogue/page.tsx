import { requirePage } from "@/lib/session";
import { listBooks, listCategories } from "@/server/services/books";
import { BookGrid, CatalogueFilters } from "@/components/books-ui";
import { Suspense } from "react";

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ q?: string; c?: string; a?: string }> }) {
  const user = await requirePage();
  const sp = await searchParams;
  const [books, categories] = await Promise.all([
    listBooks({ q: sp.q, category: sp.c, availableOnly: sp.a === "1" }, user),
    listCategories(),
  ]);
  return (
    <>
      <Suspense fallback={null}>
        <CatalogueFilters categories={categories} canAdd={user.role !== "STUDENT"} />
      </Suspense>
      <BookGrid books={books} role={user.role} categories={categories} />
    </>
  );
}
