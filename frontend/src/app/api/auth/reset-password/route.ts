import { NextResponse } from "next/server";
import { getApiUrl } from "@/lib/apiUrl";

export async function POST(request: Request) {
  const apiUrl = getApiUrl();

  try {
    const { token, password } = await request.json();
    const response = await fetch(`${apiUrl}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            typeof data.error === "string"
              ? data.error
              : "Não foi possível redefinir a senha.",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({ message: data.message });
  } catch (error) {
    console.error("Erro na rota interna de redefinição de senha: ", error);
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 },
    );
  }
}
