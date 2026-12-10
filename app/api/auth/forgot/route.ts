import { NextRequest } from "next/server";
import { createPasswordReset } from "@/lib/auth";
import { fail, ok, readJson } from "@/lib/api";
import { findUserByEmail } from "@/lib/repository";
import { z } from "zod";

const schema = z.object({ email: z.string().trim().email("Enter a valid email") });

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(req: NextRequest) {
  const body = await readJson(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid email");

  const user = findUserByEmail(parsed.data.email);
  const generic = "If an account exists for this email, a reset link has been generated.";

  if (!user) return ok({ message: generic });

  const token = createPasswordReset(user.id);
  const baseUrl = process.env.APP_URL || new URL(req.url).origin;
  const resetUrl = `${baseUrl}/reset?token=${token}`;

  if (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL,
          to: user.email,
          subject: "Reset your Productivity OS password",
          html: `<p>Hi ${escapeHtml(user.name)},</p><p>Reset your password: <a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 1 hour.</p>`,
        }),
      });
      return ok({ message: generic, emailed: true });
    } catch (error) {
      console.error("[auth] failed to send reset email", error);
      return fail("Could not send the reset email. Please try again later.", 502);
    }
  }

  // Development convenience: no mail provider configured, so return the link
  // to the requester instead of silently dropping it.
  return ok({
    message: generic,
    devResetUrl: process.env.NODE_ENV === "production" ? undefined : resetUrl,
    emailed: false,
  });
}
