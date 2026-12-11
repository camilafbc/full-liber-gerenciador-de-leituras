import { AuthPageShell } from "@/components/AuthPageShell";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "./components/ForgotPasswordForm";

export default async function ForgotPasswordPage() {
  const refreshToken = (await cookies()).get("liber_refresh_token");

  if (refreshToken) redirect("/home");

  return (
    <AuthPageShell>
      <ForgotPasswordForm />
    </AuthPageShell>
  );
}
