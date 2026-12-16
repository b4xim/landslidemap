import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { generateRandomToken } from "@/lib/crypto";
import { isSecureCookieContext, OAUTH_STATE_COOKIE_NAME } from "@/services/auth";
import { getSystemSettings } from "@/services/settings";

export async function GET() {
  const env = getEnv();
  const settings = await getSystemSettings();

  if (!settings.googleOAuthEnabled || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(new URL("/login?error=google_oauth_unconfigured", env.APP_URL));
  }

  const state = generateRandomToken(24);
  const redirectUri = `${env.APP_URL}/api/auth/google/callback`;

  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", state);
  googleUrl.searchParams.set("prompt", "select_account");

  const domain = process.env.COOKIE_DOMAIN?.trim() || undefined;
  const res = NextResponse.redirect(googleUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookieContext(),
    path: "/",
    maxAge: 600,
    ...(domain ? { domain } : {}),
  });

  return res;
}
