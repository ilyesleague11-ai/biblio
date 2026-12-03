import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { PasswordForm } from "./password-form";

export default async function PasswordPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  return <PasswordForm forced={user.mustChangePassword} />;
}
