import { addDays, daysBetween } from "./dates";
import { DUE_SOON_DAYS } from "./constants";

export type LoanKind = "returned" | "overdue" | "soon" | "active";
export interface LoanStatus {
  kind: LoanKind;
  label: string;
}

export function loanStatus(
  l: { dueAt: string; returnedAt: string | null },
  today: string,
): LoanStatus {
  if (l.returnedAt) return { kind: "returned", label: "Rendu" };
  if (l.dueAt < today) return { kind: "overdue", label: `En retard · ${daysBetween(l.dueAt, today)} j` };
  if (l.dueAt <= addDays(today, DUE_SOON_DAYS)) return { kind: "soon", label: "Échéance proche" };
  return { kind: "active", label: "En cours" };
}
