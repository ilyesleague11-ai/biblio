import { api } from "@/server/http";
import { adminDashboard, librarianDashboard, studentDashboard } from "@/server/services/stats";

export const GET = api([], async ({ user }) => {
  if (user.role === "ADMIN") return adminDashboard();
  if (user.role === "LIBRARIAN") return librarianDashboard();
  const { recos: _r, ...rest } = await studentDashboard(user.id);
  return rest;
});
