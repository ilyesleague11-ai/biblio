import { api, idParam } from "@/server/http";
import { returnLoan } from "@/server/services/circulation";

export const POST = api(["LIBRARIAN", "ADMIN"], async ({ user, params }) => returnLoan(user, idParam(params)));
