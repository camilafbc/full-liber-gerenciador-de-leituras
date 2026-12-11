import { RequestHandler } from "express";
import {
  createUserSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
} from "./auth.schemas";
import { sendPasswordResetEmail } from "./auth.mail";
import {
  createPasswordResetToken,
  resetPasswordWithToken,
  createUser,
  findRefreshToken,
  generateRefreshToken,
  getUserByEmail,
  removeRefreshToken,
} from "./auth.services";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../../types/User";
import { ExtendedRequest } from "../../types/extended-request";
import { handleDatabaseError } from "../../utils/handleDBErros";

export const signUp: RequestHandler = async (req, res) => {
  try {
    // Validar dados recebidos
    const data = createUserSchema.safeParse(req.body);
    if (!data.success) {
      return res.status(400).json({ error: data.error.flatten().fieldErrors });
    }

    // Verificar se usuário já existe
    const user = await getUserByEmail(data.data.email);
    if (user) {
      return res.status(400).json({ error: "Usuário já existe" });
    }

    // Criar usuário
    const passwordHash = await bcrypt.hash(data.data.password, 10);

    const newUser = await createUser(
      data.data.name,
      data.data.email,
      passwordHash,
      "credentials",
      data.data.email,
      data.data.imageUrl,
    );

    const accessToken = jwt.sign(
      { uuid: newUser.user.uuid },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" },
    );

    res.cookie("liber_bk_refresh_token", newUser.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });

    return res.status(201).json({
      accessToken,
      user: newUser.user,
    });
  } catch (error) {
    console.error("Erro ao criar usuário: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

export const signIn: RequestHandler = async (req, res) => {
  try {
    // Validar dados recebidos
    const data = signInSchema.safeParse(req.body);
    if (!data.success) {
      return res.status(400).json({ error: data.error.flatten().fieldErrors });
    }
    // Verificar se usuario existe
    const user = await getUserByEmail(data.data.email);
    if (!user) {
      return res.status(400).json({ error: "E-mail não cadastrado" });
    }

    if (!user.passwordHash) {
      return res.status(400).json({
        error:
          "Esta conta foi cadastrada com login social (Google) ou não possui senha definida. Acesse utilizando o Google.",
      });
    }

    const passwordCompare = await bcrypt.compare(
      data.data.password,
      user.passwordHash,
    );

    if (!passwordCompare) {
      return res.status(400).json({ error: "Usuário ou senha inválidos" });
    }

    const accessToken = jwt.sign(
      { uuid: user.uuid },
      process.env.JWT_SECRET as string,
      {
        expiresIn: "15m",
      },
    );

    const newRefreshToken = await generateRefreshToken(user.uuid);

    res.cookie("liber_bk_refresh_token", newRefreshToken.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });
    return res.status(200).json({
      accessToken,
      user: {
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        avatar: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Erro ao realizar login: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

export const userData: RequestHandler = async (req, res) => {
  try {
    const user = (req as ExtendedRequest).user as User;

    if (!user) {
      return res.status(404).json({ error: "Usuário não encontrado" });
    }

    return res.status(200).json({
      user: {
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        avatar: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Erro ao buscar dados do usuário autenticado: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

export const googleCallback: RequestHandler = async (req, res) => {
  try {
    const user = (req as ExtendedRequest).user;

    if (!user) {
      return res.status(401).json({ error: "Não autorizado" });
    }

    const accessToken = jwt.sign(
      { uuid: user.uuid },
      process.env.JWT_SECRET as string,
      {
        expiresIn: "15m",
      },
    );

    const refreshToken = await generateRefreshToken(user.uuid);
    const frontendUrl = process.env.APP_URL || "http://localhost:3000";
    return res.redirect(
      `${frontendUrl}/auth-callback?token=${accessToken}&refresh=${refreshToken.token}`,
    );
  } catch (error) {
    console.error(error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

export const refreshSession: RequestHandler = async (req, res) => {
  try {
    const refreshToken =
      req.cookies?.liber_bk_refresh_token ?? req.body?.refreshToken;

    if (!refreshToken) {
      return res.status(400).json({ error: "Refresh token é obrigatório!" });
    }

    const savedToken = await findRefreshToken(refreshToken);

    if (!savedToken) {
      return res.status(401).json({ error: "Refresh token inválido" });
    }

    if (new Date() > savedToken.expiresAt) {
      await removeRefreshToken(refreshToken);
      return res
        .status(401)
        .json({ error: "Refresh token expirado. Faça login novamente." });
    }

    const newAccesToken = jwt.sign(
      { uuid: savedToken.user.uuid },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" },
    );

    return res.status(200).json({ accessToken: newAccesToken });
  } catch (error) {
    console.error("Erro ao gerar refreshSession: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

const FORGOT_PASSWORD_MESSAGE =
  "Enviamos as instruções para redefinir sua senha para o e-mail informado, caso ele esteja cadastrado em nossa plataforma.";

export const forgotPassword: RequestHandler = async (req, res) => {
  try {
    const data = forgotPasswordSchema.safeParse(req.body);
    if (!data.success) {
      return res.status(400).json({ error: data.error.flatten().fieldErrors });
    }

    const user = await getUserByEmail(data.data.email);

    // Contas sem senha (ex.: só Google) e e-mails inexistentes recebem a mesma
    // resposta, para não revelar quais e-mails estão cadastrados.
    if (user?.passwordHash) {
      try {
        const token = await createPasswordResetToken(user.id);
        const resetUrl = `${process.env.APP_URL}/reset-password?token=${token}`;
        await sendPasswordResetEmail(user.email, user.name, resetUrl);
      } catch (error) {
        console.error("Erro ao enviar e-mail de recuperação: ", error);
      }
    }

    return res.status(200).json({ message: FORGOT_PASSWORD_MESSAGE });
  } catch (error) {
    console.error("Erro em forgotPassword: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};

export const resetPassword: RequestHandler = async (req, res) => {
  try {
    const data = resetPasswordSchema.safeParse(req.body);
    if (!data.success) {
      return res.status(400).json({ error: data.error.flatten().fieldErrors });
    }

    const passwordHash = await bcrypt.hash(data.data.password, 10);
    const success = await resetPasswordWithToken(data.data.token, passwordHash);

    if (!success) {
      return res.status(400).json({ error: "Link inválido ou expirado" });
    }

    return res.status(200).json({ message: "Senha redefinida com sucesso." });
  } catch (error) {
    console.error("Erro em resetPassword: ", error);
    const dbError = handleDatabaseError(error);
    return res.status(dbError.status).json({ error: dbError.message });
  }
};
