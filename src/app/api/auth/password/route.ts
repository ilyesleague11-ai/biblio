import { z } from "zod";
import { passwordSchema } from "@/lib/password-policy";
import { api, parseBody } from "@/server/http";
import { changeOwnPassword } from "@/server/services/users";

const schema = z.object({ current: z.string().min(1, "Mot de passe actuel requis."), next: passwordSchema });

export const POST = api(
  [],
  async ({ req, user }) => {
    const { current, next } = await parseBody(req, schema);
    await changeOwnPassword(user.id, current, next);
  },
  { allowMustChange: true },
);
