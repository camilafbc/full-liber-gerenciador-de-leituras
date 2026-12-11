import { AuthPageShell } from "@/components/AuthPageShell";
import { ResetPasswordForm } from "./components/ResetPasswordForm";

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;

  return (
    <AuthPageShell>
      <ResetPasswordForm token={token ?? ""} />
    </AuthPageShell>
  );
}
