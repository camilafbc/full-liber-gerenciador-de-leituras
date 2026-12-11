import { LoginForm } from "./components/LoginForm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthPageShell } from "@/components/AuthPageShell";

export default async function LoginPage() {
  const cookieStore = await cookies();

  const refreshToken = cookieStore.get("liber_refresh_token");

  if (refreshToken) redirect("/home");

  return (
    <AuthPageShell>
      <LoginForm />
    </AuthPageShell>
  );
}
