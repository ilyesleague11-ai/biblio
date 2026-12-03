import { z } from "zod";
import { api, parseBody } from "@/server/http";
import { createBook, listBooks } from "@/server/services/books";

const bookSchema = z.object({
  title: z.string().trim().min(1, "Titre, auteur et catégorie requis.").max(200),
  author: z.string().trim().min(1, "Titre, auteur et catégorie requis.").max(120),
  category: z.string().trim().min(1, "Titre, auteur et catégorie requis.").max(60),
  isbn: z.string().trim().max(32).optional(),
  copies: z.coerce.number().int().min(1, "Entre 1 et 10 exemplaires.").max(10, "Entre 1 et 10 exemplaires.").default(1),
});

export const GET = api([], async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  return listBooks({ q: sp.get("q") ?? undefined, category: sp.get("category") ?? undefined, availableOnly: sp.get("available") === "1" }, user);
});

export const POST = api(["LIBRARIAN", "ADMIN"], async ({ req, user }) => createBook(user, await parseBody(req, bookSchema)));
