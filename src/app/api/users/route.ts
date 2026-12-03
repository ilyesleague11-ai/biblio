import { z } from "zod";
import { api, parseBody } from "@/server/http";
import { createUser, listUsers } from "@/server/services/users";

const schema = z.object({
  name: z.string().trim().min(1, "Nom et e-mail requis.").max(120),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  role: z.enum(["STUDENT", "LIBRARIAN", "ADMIN"]),
});

export const GET = api(["ADMIN"], async () => listUsers());
export const POST = api(["ADMIN"], async ({ req, user }) => createUser(user, await parseBody(req, schema)));
