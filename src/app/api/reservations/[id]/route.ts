import { api, idParam } from "@/server/http";
import { cancelReservation } from "@/server/services/circulation";

export const DELETE = api([], async ({ user, params }) => cancelReservation(user, idParam(params)));
