import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { RoleName, TokenType, UserStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { generateRandomToken, hashPassword, sha256Hex, verifyPassword } from "@/lib/crypto";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/services/mailer";
import { logAuditEvent } from "@/services/audit";

export const SESSION_COOKIE_NAME = "lm_session";
export const OAUTH_STATE_COOKIE_NAME = "lm_oauth_state";

export interface AuthenticatedUser {
  id: string;
  email: string;
  roleCode: RoleName;
  status: UserStatus;
  emailVerifiedAt: Date | null;
  fullName: string;
  phone: string | null;
  organization: string | null;
  districtInterest: string | null;
  sessionId: string;
}

export function isSecureCookieContext(): boolean {
  const appUrl = process.env.APP_URL || "";
  return appUrl.startsWith("https://");
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const env = getEnv();
  const rawToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent?.slice(0, 300) ?? null,
    },
  });

  return { rawToken, expiresAt };
}

export function attachSessionCookie(response: NextResponse, rawToken: string, expiresAt: Date) {
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(),
    path: "/",
    expires: expiresAt,
    ...(domain ? { domain } : {}),
  });
}

export function clearSessionCookie(response: NextResponse) {
  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(),
    path: "/",
    maxAge: 0,
    ...(domain ? { domain } : {}),
  });
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          profile: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.status !== UserStatus.ACTIVE) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    roleCode: session.user.roleCode,
    status: session.user.status,
    emailVerifiedAt: session.user.emailVerifiedAt,
    fullName: session.user.profile?.fullName ?? session.user.email.split("@")[0] ?? "User",
    phone: session.user.profile?.phone ?? null,
    organization: session.user.profile?.organization ?? null,
    districtInterest: session.user.profile?.districtInterest ?? null,
    sessionId: session.id,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (user.roleCode !== RoleName.ADMIN && user.roleCode !== RoleName.SUPER_ADMIN) {
    throw new AuthError("Administrator access required", 403);
  }
  return user;
}

export async function requireSuperAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (user.roleCode !== RoleName.SUPER_ADMIN) {
    throw new AuthError("Super administrator access required", 403);
  }
  return user;
}

export async function destroyCurrentSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return;
  const tokenHash = sha256Hex(rawToken);
  await prisma.session.deleteMany({ where: { tokenHash } });
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  organization?: string;
  districtInterest?: string;
  ipAddress?: string | null;
}) {
  const settings = await prisma.systemSettings.findUnique({ where: { id: "singleton" } });
  if (settings && !settings.registrationEnabled) {
    throw new AuthError("New user registration is currently disabled", 403);
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AuthError("An account with this email already exists", 409);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      roleCode: RoleName.USER,
      status: UserStatus.ACTIVE,
      profile: {
        create: {
          fullName: input.fullName.trim(),
          phone: input.phone?.trim() || null,
          organization: input.organization?.trim() || null,
          districtInterest: input.districtInterest?.trim() || null,
        },
      },
    },
    include: { profile: true },
  });

  await issueVerificationToken(user.id, user.email, user.profile?.fullName ?? "User");
  await logAuditEvent({
    actorId: user.id,
    action: "USER_REGISTERED",
    targetType: "User",
    targetId: user.id,
    ipAddress: input.ipAddress,
  });

  return user;
}

export async function authenticateWithPassword(input: {
  email: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { profile: true },
  });

  if (!user || !user.passwordHash) {
    throw new AuthError("Invalid email or password", 401);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AuthError("Invalid email or password", 401);
  }

  if (user.status === UserStatus.SUSPENDED) {
    throw new AuthError("Your account has been suspended. Please contact support.", 403);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  if (user.roleCode === RoleName.ADMIN || user.roleCode === RoleName.SUPER_ADMIN) {
    await logAuditEvent({
      actorId: user.id,
      action: "ADMIN_LOGIN",
      targetType: "User",
      targetId: user.id,
      ipAddress: input.ipAddress,
    });
  }

  const session = await createSession(user.id, {
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return { user, session };
}

export async function issueVerificationToken(userId: string, email: string, fullName: string) {
  const env = getEnv();
  const rawToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.verificationToken.create({
    data: {
      userId,
      type: TokenType.EMAIL_VERIFY,
      tokenHash,
      expiresAt,
    },
  });

  const verifyUrl = `${env.APP_URL}/verify-email?token=${rawToken}`;
  await sendVerificationEmail(email, fullName, verifyUrl);
  return { rawToken, verifyUrl };
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = sha256Hex(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.type !== TokenType.EMAIL_VERIFY || record.usedAt || record.expiresAt <= new Date()) {
    throw new AuthError("Verification link is invalid or has expired", 400);
  }

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);
}

export async function issuePasswordResetToken(email: string) {
  const env = getEnv();
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalized },
    include: { profile: true },
  });

  if (!user || user.status === UserStatus.SUSPENDED) {
    // Do not leak account existence
    return;
  }

  const rawToken = generateRandomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      type: TokenType.PASSWORD_RESET,
      tokenHash,
      expiresAt,
    },
  });

  const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;
  await sendPasswordResetEmail(user.email, user.profile?.fullName ?? "User", resetUrl);
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string) {
  const tokenHash = sha256Hex(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.type !== TokenType.PASSWORD_RESET || record.usedAt || record.expiresAt <= new Date()) {
    throw new AuthError("Password reset link is invalid or has expired", 400);
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    // Revoke existing sessions on password reset
    prisma.session.deleteMany({ where: { userId: record.userId } }),
  ]);
}

export class AuthError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
