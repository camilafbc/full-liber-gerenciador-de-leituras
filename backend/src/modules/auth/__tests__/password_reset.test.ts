import { prisma } from "../../../libs/prisma";
import bcrypt from "bcrypt";
import crypto from "crypto";
import server from "../../../server";
import request from "supertest";
import { sendPasswordResetEmail } from "../auth.mail";

jest.mock("../auth.mail", () => ({
  sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
}));

const mockedSend = sendPasswordResetEmail as jest.Mock;

describe("Módulo de Autenticação - Recuperação de senha", () => {
  const email = "recuperacao@example.com";
  const oldPassword = "@Teste123";
  const newPassword = "@Nova1234";

  const createResetToken = async (
    userId: number,
    overrides: { expiresAt?: Date; usedAt?: Date } = {},
  ) => {
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
        expiresAt: overrides.expiresAt ?? new Date(Date.now() + 60 * 60 * 1000),
        usedAt: overrides.usedAt,
      },
    });
    return token;
  };

  let userId: number;

  beforeEach(async () => {
    await prisma.user.deleteMany();
    const user = await prisma.user.create({
      data: {
        name: "Leitor Recuperação",
        email,
        passwordHash: await bcrypt.hash(oldPassword, 10),
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("POST /auth/forgot-password", () => {
    it("envia e-mail para usuário com senha e salva apenas o hash do token", async () => {
      const response = await request(server)
        .post("/auth/forgot-password")
        .send({ email });

      expect(response.status).toBe(200);
      expect(mockedSend).toHaveBeenCalledTimes(1);

      const resetUrl = mockedSend.mock.calls[0][2] as string;
      const token = new URL(resetUrl).searchParams.get("token") as string;
      const saved = await prisma.passwordResetToken.findMany({
        where: { userId },
      });

      expect(saved).toHaveLength(1);
      expect(saved[0].tokenHash).not.toBe(token);
    });

    it("responde 200 sem enviar e-mail para e-mail inexistente", async () => {
      const response = await request(server)
        .post("/auth/forgot-password")
        .send({ email: "naoexiste@example.com" });

      expect(response.status).toBe(200);
      expect(mockedSend).not.toHaveBeenCalled();
    });

    it("responde 200 sem enviar e-mail para conta sem senha (Google)", async () => {
      await prisma.user.create({
        data: { name: "Google User", email: "google@example.com" },
      });

      const response = await request(server)
        .post("/auth/forgot-password")
        .send({ email: "google@example.com" });

      expect(response.status).toBe(200);
      expect(mockedSend).not.toHaveBeenCalled();
    });

    it("mantém a resposta 200 mesmo se o envio do e-mail falhar", async () => {
      mockedSend.mockRejectedValueOnce(new Error("resend fora do ar"));

      const response = await request(server)
        .post("/auth/forgot-password")
        .send({ email });

      expect(response.status).toBe(200);
    });

    it("rejeita e-mail inválido", async () => {
      const response = await request(server)
        .post("/auth/forgot-password")
        .send({ email: "invalido" });

      expect(response.status).toBe(400);
    });
  });

  describe("POST /auth/reset-password", () => {
    it("redefine a senha, permite login e revoga refresh tokens", async () => {
      await prisma.refreshToken.create({
        data: {
          userId,
          token: "refresh-antigo",
          expiresAt: new Date(Date.now() + 100000),
        },
      });
      const token = await createResetToken(userId);

      const response = await request(server)
        .post("/auth/reset-password")
        .send({ token, password: newPassword });

      expect(response.status).toBe(200);
      expect(await prisma.refreshToken.count({ where: { userId } })).toBe(0);

      const oldLogin = await request(server)
        .post("/auth/signin")
        .send({ email, password: oldPassword });
      const newLogin = await request(server)
        .post("/auth/signin")
        .send({ email, password: newPassword });

      expect(oldLogin.status).toBe(400);
      expect(newLogin.status).toBe(200);
    });

    it("não permite reutilizar o mesmo token", async () => {
      const token = await createResetToken(userId);

      await request(server)
        .post("/auth/reset-password")
        .send({ token, password: newPassword });
      const second = await request(server)
        .post("/auth/reset-password")
        .send({ token, password: "@Outra123" });

      expect(second.status).toBe(400);
      expect(second.body.error).toBe("Link inválido ou expirado");
    });

    it("rejeita token expirado", async () => {
      const token = await createResetToken(userId, {
        expiresAt: new Date(Date.now() - 1000),
      });

      const response = await request(server)
        .post("/auth/reset-password")
        .send({ token, password: newPassword });

      expect(response.status).toBe(400);
    });

    it("rejeita token inexistente", async () => {
      const response = await request(server)
        .post("/auth/reset-password")
        .send({ token: "token-falso", password: newPassword });

      expect(response.status).toBe(400);
    });

    it("rejeita senha fraca sem consumir o token", async () => {
      const token = await createResetToken(userId);

      const response = await request(server)
        .post("/auth/reset-password")
        .send({ token, password: "fraca" });

      expect(response.status).toBe(400);
      const saved = await prisma.passwordResetToken.findFirst({
        where: { userId },
      });
      expect(saved?.usedAt).toBeNull();
    });
  });
});
