import { z } from "zod";
import {
  OTP_MAX_SENDS_PER_WINDOW,
  canAttemptOtp,
  generateOtpCode,
  hashOtpCode,
  isOtpExpired,
  otpExpiresAt,
  otpRateWindowStart,
  verifyOtpCode,
} from "@/core/auth/otp";
import {
  generateSessionToken,
  hashSessionToken,
  isSessionExpired,
  sessionExpiresAt,
} from "@/core/auth/token";
import { prisma } from "@/db/prisma";
import { getEnv } from "../env";
import { getEmailSender } from "./email";

const emailSchema = z.string().trim().toLowerCase().email();

export function normalizeEmail(rawEmail: string): string {
  return emailSchema.parse(rawEmail);
}

export function isValidEmail(rawEmail: string): boolean {
  return emailSchema.safeParse(rawEmail).success;
}

export type RequestCodeResult =
  | { status: "SENT" }
  | { status: "RATE_LIMITED" }
  | { status: "INVALID_EMAIL" };

export async function requestLoginCode(rawEmail: string): Promise<RequestCodeResult> {
  if (!isValidEmail(rawEmail)) return { status: "INVALID_EMAIL" };

  const email = normalizeEmail(rawEmail);
  const secret = getEnv().SESSION_SECRET;
  const now = new Date();

  const recentSends = await prisma.otpCode.count({
    where: { email, createdAt: { gte: otpRateWindowStart(now) } },
  });

  if (recentSends >= OTP_MAX_SENDS_PER_WINDOW) {
    return { status: "RATE_LIMITED" };
  }

  const code = generateOtpCode();

  await prisma.otpCode.create({
    data: {
      email,
      codeHash: hashOtpCode(code, secret),
      expiresAt: otpExpiresAt(now),
    },
  });

  await getEmailSender().send({
    to: email,
    subject: "Код входа в «Забота.»",
    text: `Твой код входа: ${code}. Он действует 10 минут. Если ты не запрашивал код, просто проигнорируй письмо.`,
  });

  return { status: "SENT" };
}

export type VerifyCodeResult =
  | { status: "OK"; token: string; userId: string }
  | { status: "INVALID" }
  | { status: "EXPIRED" }
  | { status: "TOO_MANY_ATTEMPTS" }
  | { status: "NO_CODE" }
  | { status: "INVALID_EMAIL" };

export async function verifyLoginCode(
  rawEmail: string,
  rawCode: string,
): Promise<VerifyCodeResult> {
  if (!isValidEmail(rawEmail)) return { status: "INVALID_EMAIL" };

  const email = normalizeEmail(rawEmail);
  const code = rawCode.trim();
  const secret = getEnv().SESSION_SECRET;
  const now = new Date();

  const record = await prisma.otpCode.findFirst({
    where: { email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!record) return { status: "NO_CODE" };
  if (isOtpExpired(record.expiresAt, now)) return { status: "EXPIRED" };
  if (!canAttemptOtp(record.attempts)) return { status: "TOO_MANY_ATTEMPTS" };

  if (!verifyOtpCode(code, record.codeHash, secret)) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    return { status: "INVALID" };
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: { emailVerifiedAt: now, deletedAt: null },
    create: { email, emailVerifiedAt: now },
  });

  const token = generateSessionToken();

  await prisma.$transaction([
    prisma.otpCode.update({
      where: { id: record.id },
      data: { consumedAt: now },
    }),
    prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt: sessionExpiresAt(now),
      },
    }),
  ]);

  return { status: "OK", token, userId: user.id };
}

export async function getSessionUser(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });

  if (!session) return null;
  if (isSessionExpired(session.expiresAt)) return null;
  if (session.user.deletedAt) return null;

  return session.user;
}

export async function revokeSession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
}
