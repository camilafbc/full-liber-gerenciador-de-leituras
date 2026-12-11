import { resend } from "../../libs/resend";

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const sendPasswordResetEmail = async (
  to: string,
  name: string,
  resetUrl: string,
): Promise<void> => {
  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL as string,
    to,
    subject: "Redefinição de senha - Líber",
    html: `
      <p>Olá, ${escapeHtml(name)}!</p>
      <p>Recebemos um pedido para redefinir a senha da sua conta no Líber.</p>
      <p><a href="${resetUrl}">Clique aqui para criar uma nova senha</a></p>
      <p>Este link expira em 1 hora e só pode ser usado uma vez.</p>
      <p>Se você não fez esse pedido, ignore este e-mail.</p>
    `,
  });

  if (error) {
    throw new Error(`Falha ao enviar e-mail: ${error.message}`);
  }
};
