
import { z } from "zod";
import { api, idParam, parseBody } from "@/server/http";
import {
  archiveBook,
  getBook,
  updateBook,
} from "@/server/services/books";

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titre, auteur et catégorie requis.")
    .max(200),

  author: z
    .string()
    .trim()
    .min(1, "Titre, auteur et catégorie requis.")
    .max(120),

  category: z
    .string()
    .trim()
    .min(1, "Titre, auteur et catégorie requis.")
    .max(60),

  isbn: z.string().trim().max(32).optional(),

  addCopies: z.coerce
    .number()
    .int()
    .min(0, "Entre 0 et 10 exemplaires.")
    .max(10, "Entre 0 et 10 exemplaires.")
    .default(0),
});

export const GET = api(
  [],
  async ({ user, params }) => getBook(idParam(params), user)
);

export const PATCH = api(
  ["LIBRARIAN", "ADMIN"],
  async ({ req, user, params }) => {
    const input = await parseBody(req, schema);

    return updateBook(user, idParam(params), input);
  }
);

export const DELETE = api(
  ["LIBRARIAN", "ADMIN"],
  async ({ user, params }) =>
    archiveBook(user, idParam(params))
);
