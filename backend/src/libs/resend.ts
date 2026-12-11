import { Resend } from "resend";

// Cliente único do Resend, reaproveitado por todo o backend.
// Em testes a chave pode não existir, por isso usamos um valor de fallback.
export const resend = new Resend(process.env.RESEND_API_KEY ?? "re_test_key");
