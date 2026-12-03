
import { NextResponse } from "next/server";
import { z, ZodError, type ZodType } from "zod";
import { Prisma, type Role } from "@prisma/client";
import { AppError, forbidden } from "./errors";
import { requireApiUser, type SessionUser } from "@/lib/session";

type Ctx = { params: Promise<Record<string, string>> };
type Args<U> = {
  req: Request;
  user: U;
  params: Record<string, string>;
};

function checkOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    throw forbidden("Origine non autorisée.");
  }
}

export function toResponse(e: unknown) {
  if (e instanceof AppError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }

  if (e instanceof ZodError) {
    return NextResponse.json(
      { error: e.issues[0]?.message ?? "Données invalides." },
      { status: 400 }
    );
  }

  if (
    e instanceof Prisma.PrismaClientKnownRequestError &&
    (e.code === "P2002" || e.code === "P2003")
  ) {
    return NextResponse.json(
      { error: "Cette opération entre en conflit avec une donnée existante." },
      { status: 409 }
    );
  }

  console.error(e);
  return NextResponse.json(
    { error: "Erreur interne du serveur." },
    { status: 500 }
  );
}

async function run<U>(
  req: Request,
  ctx: Ctx,
  getUser: () => Promise<U>,
  fn: (a: Args<U>) => Promise<unknown>
) {
  try {
    if (req.method !== "GET") checkOrigin(req);

    const params = await ctx.params;
    const user = await getUser();
    const data = await fn({ req, user, params });

    return NextResponse.json({ data: data ?? null });
  } catch (e) {
    return toResponse(e);
  }
}

/** Route protégée : session valide + rôle autorisé. */
export const api =
  (
    roles: Role[],
    fn: (a: Args<SessionUser>) => Promise<unknown>,
    opts?: { allowMustChange?: boolean }
  ) =>
  (req: Request, ctx: Ctx) =>
    run(req, ctx, () => requireApiUser(roles, opts?.allowMustChange), fn);

export const publicApi =
  (fn: (a: Args<null>) => Promise<unknown>) =>
  (req: Request, ctx: Ctx) =>
    run(req, ctx, async () => null, fn);

/**
 * Parse and validate request body while preserving
 * the Zod schema's output type, including defaults.
 */
export async function parseBody<S extends ZodType>(
  req: Request,
  schema: S
): Promise<z.output<S>> {
  return schema.parse(await req.json().catch(() => ({})));
}

export function idParam(
  params: Record<string, string>,
  key = "id"
): number {
  const n = Number(params[key]);

  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, "Identifiant invalide.");
  }

  return n;
}
