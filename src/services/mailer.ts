import nodemailer from "nodemailer";
import { getEnv } from "@/lib/env";

interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(options: SendMailOptions): Promise<{ delivered: boolean; previewUrl?: string }> {
  const env = getEnv();
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    if (env.NODE_ENV !== "production") {
      console.info(`[DEV MAIL] To: ${options.to} | Subject: ${options.subject}\n${options.text}`);
    } else {
      console.warn(`SMTP not configured; email to ${options.to} (${options.subject}) was not sent.`);
    }
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === "true",
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return { delivered: true };
}

export async function sendVerificationEmail(to: string, fullName: string, verifyUrl: string) {
  return sendMail({
    to,
    subject: "Verify your Landslide Map email address",
    text: `Hello ${fullName},\n\nVerify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #141c24; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your Landslide Map account</h2>
        <p style="line-height: 1.6; color: #3d4a57;">Hello ${escapeHtml(fullName)},</p>
        <p style="line-height: 1.6; color: #3d4a57;">Confirm your email address to complete registration on Landslide Map.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background: #14281d; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 4px; font-weight: 600;">Verify Email Address</a>
        </p>
        <p style="font-size: 13px; color: #5c6a77;">If the button does not work, copy this URL:<br/>${escapeHtml(verifyUrl)}</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, fullName: string, resetUrl: string) {
  return sendMail({
    to,
    subject: "Reset your Landslide Map password",
    text: `Hello ${fullName},\n\nReset your password by visiting:\n${resetUrl}\n\nThis link expires in 1 hour. If you did not request a reset, ignore this email.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #141c24; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2 style="margin: 0 0 12px; font-size: 20px;">Password Reset Request</h2>
        <p style="line-height: 1.6; color: #3d4a57;">Hello ${escapeHtml(fullName)},</p>
        <p style="line-height: 1.6; color: #3d4a57;">We received a request to reset your password for Landslide Map. This link expires in 1 hour.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #14281d; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 4px; font-weight: 600;">Reset Password</a>
        </p>
        <p style="font-size: 13px; color: #5c6a77;">If you did not request this, you can safely ignore this message.</p>
      </div>
    `,
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
