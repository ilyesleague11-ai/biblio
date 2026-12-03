import { api } from "@/server/http";
import { recommendationsFor } from "@/server/services/recommendations";

export const GET = api(["STUDENT"], async ({ user }) => (await recommendationsFor(user.id)).map(({ book: _b, ...rec }) => rec));
