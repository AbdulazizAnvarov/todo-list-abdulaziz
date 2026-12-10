import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

/**
 * Server-side Gemini connectivity check. The API key never leaves this process.
 */
export async function POST() {
  try {
    await requireUser();
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      return ok({ connected: false, message: "GEMINI_API_KEY is not configured on the server." });
    }
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Reply with the single word: OK" }] }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return ok({
        connected: false,
        message: `Gemini responded with HTTP ${response.status}. ${text.slice(0, 200)}`,
      });
    }
    return ok({ connected: true, message: `Gemini is connected (${model}).` });
  } catch (error) {
    return handleError(error);
  }
}
