import { prisma } from "../../libs/prisma";
import { createRefreshToken } from "../../utils/createRefreshToken";
import crypto from "crypto";

const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

// Guardamos só o hash: se o banco vazar, os links não podem ser reutilizados.
const hashResetToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");

export const createPasswordResetToken = async (
  userId: number,
): Promise<string> => {
  const token = crypto.randomBytes(32).toString("hex");

  await prisma.$transaction([
    // Invalida pedidos anteriores ainda não usados
    prisma.passwordResetToken.deleteMany({ where: { userId, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashResetToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    }),
  ]);

  return token;
};

export const resetPasswordWithToken = async (
  token: string,
  passwordHash: string,
): Promise<boolean> => {
  return prisma.$transaction(async (tx) => {
    const saved = await tx.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
    });

    if (!saved || saved.usedAt || saved.expiresAt < new Date()) {
      return false;
    }

    // updateMany com usedAt: null garante uso único mesmo com requisições simultâneas
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: saved.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count === 0) return false;

    await tx.user.update({
      where: { id: saved.userId },
      data: { passwordHash },
    });
    // Encerra todas as sessões ativas
    await tx.refreshToken.deleteMany({ where: { userId: saved.userId } });

    return true;
  });
};

export const getUserByEmail = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });
  return user;
};

export const getUserByUuid = async (uuid: string) => {
  const user = await prisma.user.findUnique({
    where: { uuid },
  });
  return user;
};

export const existingAccount = async (
  provider: string,
  providerAccountId: string,
) => {
  const account = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    include: { user: true },
  });
  return account;
};

export const createAccount = async (
  userId: number,
  provider: string,
  providerAccountId: string,
) => {
  const account = await prisma.account.create({
    data: { userId, provider, providerAccountId },
  });
  return account;
};

export const createUser = async (
  name: string,
  email: string,
  passwordHash: string | null,
  provider: string,
  providerAccountId: string,
  imageUrl?: string,
) => {
  return prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name,
        email,
        avatarUrl: imageUrl,
        ...(passwordHash != null ? { passwordHash } : {}),
      },
    });

    const account = await tx.account.create({
      data: { userId: newUser.id, provider, providerAccountId },
    });

    const refreshToken = await tx.refreshToken.create({
      data: {
        userId: newUser.id,
        token: createRefreshToken(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: newUser.id,
        name,
        email,
        uuid: newUser.uuid,
        avatarUrl: newUser.avatarUrl,
        imageUrl: newUser.avatarUrl,
      },
      account: { uuid: account.uuid },
      refreshToken: refreshToken.token,
    };
  });
};

export const generateRefreshToken = async (userUuid: string) => {
  const user = await prisma.user.findUnique({
    where: { uuid: userUuid },
  });

  if (!user) {
    throw new Error("Usuário não identificado");
  }

  const refreshToken = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: createRefreshToken(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  return refreshToken;
};

export const findRefreshToken = async (refreshToken: string) => {
  const token = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    include: { user: true },
  });
  return token;
};

export const removeRefreshToken = async (refreshToken: string) => {
  await prisma.refreshToken.delete({ where: { token: refreshToken } });
  return true;
};
