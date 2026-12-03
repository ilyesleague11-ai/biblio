import { z } from "zod";
import { api, idParam, parseBody } from "@/server/http";
import { deleteUser, setRole } from "@/server/services/users";

const schema = z.object({ role: z.enum(["STUDENT", "LIBRARIAN", "ADMIN"]) });

export const PATCH = api(["ADMIN"], async ({ req, user, params }) =>
  setRole(user, idParam(params), (await parseBody(req, schema)).role),
);
export const DELETE = api(["ADMIN"], async ({ user, params }) => deleteUser(user, idParam(params)));
