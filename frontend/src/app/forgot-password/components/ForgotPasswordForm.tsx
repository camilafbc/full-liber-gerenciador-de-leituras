"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  ForgotPasswordInput,
  forgotPasswordSchema,
} from "@/schemas/forgotPassword.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

export const ForgotPasswordForm = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async ({ email }: ForgotPasswordInput) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Não foi possível processar o pedido.",
        );
      }

      setSuccessMessage(data.message);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível processar o pedido.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md shadow-lg">
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardHeader className="border-b">
          <CardTitle className="text-xl">Esqueceu a senha?</CardTitle>
          <CardDescription>
            Informe seu e-mail e enviaremos um link para criar uma nova senha.
          </CardDescription>
        </CardHeader>
        <CardContent className="py-6">
          {successMessage ? (
            <Alert
              role="status"
              className="border-emerald-500/40 bg-emerald-50 text-emerald-900"
            >
              <AlertTitle className="flex items-center gap-2 font-semibold text-emerald-800">
                <span aria-hidden>✅</span> E-mail enviado!
              </AlertTitle>
              <AlertDescription className="text-emerald-800/90">
                {successMessage} Verifique também sua caixa de spam.
              </AlertDescription>
            </Alert>
          ) : (
            <FieldSet className="w-full">
              <FieldGroup className="w-full gap-4">
                {error && (
                  <Alert
                    variant="destructive"
                    className="border-destructive/40 bg-destructive/10 text-destructive"
                  >
                    <AlertTitle className="flex items-center gap-2 font-semibold">
                      <span aria-hidden>❌</span> Não foi possível enviar o e-mail
                    </AlertTitle>
                    <AlertDescription className="text-destructive/90">
                      {error}
                    </AlertDescription>
                  </Alert>
                )}
                <Controller
                  name="email"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor="email">E-mail</FieldLabel>
                      <Input
                        {...field}
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="seuemail@email.com"
                      />
                      {errors.email && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              </FieldGroup>
            </FieldSet>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3 border-t pt-6">
          {!successMessage && (
            <Button type="submit" disabled={loading} className="w-full">
              {loading && <Loader2 className="animate-spin" />}
              {loading ? "Enviando..." : "Enviar link"}
            </Button>
          )}
          <Link
            href="/login"
            className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Voltar para o login
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
};
