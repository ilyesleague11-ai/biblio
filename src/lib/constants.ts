export const LOAN_DAYS = 14;
export const MAX_ACTIVE_LOANS = 5;
export const MAX_RESERVATIONS = 3;
export const RESERVATION_DAYS = 3;
export const DUE_SOON_DAYS = 3;
export const MAX_COPIES_PER_OPERATION = 10;

export const ROLE_LABEL = {
  STUDENT: "Étudiant",
  LIBRARIAN: "Bibliothécaire",
  ADMIN: "Administrateur",
} as const;
export type RoleKey = keyof typeof ROLE_LABEL;
