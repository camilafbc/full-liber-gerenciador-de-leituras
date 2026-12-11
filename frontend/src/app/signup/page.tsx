import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignUpForm } from "./components/SignUpForm";
import { AuthPageShell } from "@/components/AuthPageShell";

export default async function SignUpPage() {
  const refreshToken = (await cookies()).get("liber_refresh_token");

  if (refreshToken) redirect("/home");

  return (
    <AuthPageShell>
      <SignUpForm />
    </AuthPageShell>
  );
}
