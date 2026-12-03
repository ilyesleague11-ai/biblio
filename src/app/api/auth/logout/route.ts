import { destroySession } from "@/lib/session";
import { publicApi } from "@/server/http";

export const POST = publicApi(async () => {
  await destroySession();
  return { ok: true };
});
