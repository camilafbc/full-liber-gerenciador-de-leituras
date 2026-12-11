import { z } from "zod";

export const forgotPasswordSchema = z.object({
  email: z.email("E-mail inválido").trim(),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
