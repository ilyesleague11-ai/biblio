import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const user = await getSession();
  if (user) redirect(user.mustChangePassword ? "/password" : "/");
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE;
  const demo = demoMode === "true" || (process.env.NODE_ENV !== "production" && demoMode !== "false");
  return <LoginForm demo={demo} demoPassword={process.env.NEXT_PUBLIC_DEMO_PASSWORD || "Demo#2026!"} />;
}
