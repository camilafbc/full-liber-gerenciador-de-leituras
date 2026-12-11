import { NextResponse } from "next/server";
import { getApiUrl } from "@/lib/apiUrl";

export async function POST(request: Request) {
  const apiUrl = getApiUrl();

  try {
    const { email } = await request.json();
    const response = await fetch(`${apiUrl}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            typeof data.error === "string"
              ? data.error
              : "Não foi possível processar o pedido.",
        },
        { status: response.status },
      );
    }

    return NextResponse.json({ message: data.message });
  } catch (error) {
    console.error("Erro na rota interna de recuperação de senha: ", error);
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 },
    );
  }
}
