import type { Prisma, Role } from "@prisma/client";

export type Actor = { id: number; role: Role };
export type Tx = Prisma.TransactionClient;
