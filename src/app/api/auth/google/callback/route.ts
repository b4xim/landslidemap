import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { RoleName, UserStatus } from "@prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import {
  attachSessionCookie,
  createSession,
  isSecureCookieContext,
  OAUTH_STATE_COOKIE_NAME,
} from "@/services/auth";
import { getSystemSettings } from "@/services/settings";
import { logAuditEvent } from "@/services/audit";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
}

export async function GET(req: NextRequest) {
  const env = getEnv();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(new URL("/login?error=google_cancelled", env.APP_URL));
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/login?error=oauth_state_mismatch", env.APP_URL));
  }

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/login?error=google_oauth_unconfigured", env.APP_URL));
  }

  try {
    const redirectUri = `${env.APP_URL}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?error=google_token_exchange_failed", env.APP_URL));
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=google_no_token", env.APP_URL));
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      return NextResponse.redirect(new URL("/login?error=google_userinfo_failed", env.APP_URL));
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    if (!profile.email || !profile.sub) {
      return NextResponse.redirect(new URL("/login?error=google_incomplete_profile", env.APP_URL));
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const settings = await getSystemSettings();

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.sub }, { email: normalizedEmail }],
      },
      include: { profile: true },
    });

    const ip = getClientIp(req.headers);

    if (!user) {
      if (!settings.registrationEnabled) {
        return NextResponse.redirect(new URL("/login?error=registration_disabled", env.APP_URL));
      }

      user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          googleId: profile.sub,
          roleCode: RoleName.USER,
          status: UserStatus.ACTIVE,
          emailVerifiedAt: profile.email_verified ? new Date() : null,
          lastLoginAt: new Date(),
          profile: {
            create: {
              fullName: profile.name?.trim() || normalizedEmail.split("@")[0] || "User",
            },
          },
        },
        include: { profile: true },
      });

      await logAuditEvent({
        actorId: user.id,
        action: "USER_REGISTERED_GOOGLE",
        targetType: "User",
        targetId: user.id,
        ipAddress: ip,
      });
    } else {
      if (user.status === UserStatus.SUSPENDED) {
        return NextResponse.redirect(new URL("/login?error=account_suspended", env.APP_URL));
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId ?? profile.sub,
          emailVerifiedAt: user.emailVerifiedAt ?? (profile.email_verified ? new Date() : null),
          lastLoginAt: new Date(),
        },
      });

      if (user.roleCode === RoleName.ADMIN || user.roleCode === RoleName.SUPER_ADMIN) {
        await logAuditEvent({
          actorId: user.id,
          action: "ADMIN_LOGIN_GOOGLE",
          targetType: "User",
          targetId: user.id,
          ipAddress: ip,
        });
      }
    }

    const session = await createSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get("user-agent"),
    });

    const oauthTarget = cookieStore.get("lm_oauth_target")?.value;
    const isAdminUser =
      user.roleCode === RoleName.ADMIN || user.roleCode === RoleName.SUPER_ADMIN;
    const protocol = env.APP_URL.startsWith("https://") ? "https" : "http";
    const destinationUrl =
      oauthTarget === "admin" && isAdminUser && env.ADMIN_SUBDOMAIN_HOST
        ? new URL("/", `${protocol}://${env.ADMIN_SUBDOMAIN_HOST}`)
        : new URL(oauthTarget === "admin" && isAdminUser ? "/admin" : "/map", env.APP_URL);

    const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
    const res = NextResponse.redirect(destinationUrl);
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookieContext(),
      path: "/",
      maxAge: 0,
      ...(domain ? { domain } : {}),
    });
    res.cookies.set("lm_oauth_target", "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookieContext(),
      path: "/",
      maxAge: 0,
      ...(domain ? { domain } : {}),
    });
    attachSessionCookie(res, session.rawToken, session.expiresAt);
    return res;
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(new URL("/login?error=oauth_unexpected", env.APP_URL));
  }
}
