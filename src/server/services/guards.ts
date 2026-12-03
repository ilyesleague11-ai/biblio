import { forbidden } from "../errors";
import type { Actor } from "./types";

export const isStaff = (a: Actor) => a.role === "LIBRARIAN" || a.role === "ADMIN";
export function requireStaff(a: Actor) {
  if (!isStaff(a)) throw forbidden();
}
export function requireAdmin(a: Actor) {
  if (a.role !== "ADMIN") throw forbidden();
}
export function requireStudent(a: Actor) {
  if (a.role !== "STUDENT") throw forbidden("Action réservée aux étudiants.");
}
