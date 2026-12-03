import { api, idParam } from "@/server/http";
import { convertReservation } from "@/server/services/circulation";

export const POST = api(["LIBRARIAN", "ADMIN"], async ({ user, params }) => convertReservation(user, idParam(params)));
