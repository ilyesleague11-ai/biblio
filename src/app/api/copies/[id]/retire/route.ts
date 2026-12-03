import { api, idParam } from "@/server/http";
import { retireCopy } from "@/server/services/books";

export const POST = api(["LIBRARIAN", "ADMIN"], async ({ user, params }) => retireCopy(user, idParam(params)));
