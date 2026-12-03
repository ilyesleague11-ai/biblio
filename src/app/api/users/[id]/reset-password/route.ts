import { api, idParam } from "@/server/http";
import { resetPassword } from "@/server/services/users";

export const POST = api(["ADMIN"], async ({ user, params }) => resetPassword(user, idParam(params)));
