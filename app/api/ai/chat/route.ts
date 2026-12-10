import { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import {
  ASSISTANT_SYSTEM,
  buildProductivityContext,
  callGemini,
  checkRateLimit,
  getGeminiModel,
} from "@/lib/ai";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1, "Message is empty").max(4000, "Message is too long"),
});

const schema = z.object({
  messages: z.array(messageSchema).min(1).max(20),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(user.id)) {
      return fail("Rate limit reached. Please wait a moment before sending another message.", 429);
    }

    const body = await readJson(req);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid request");

    const messages = parsed.data.messages.slice(-12);
    const context = buildProductivityContext(user.id, user.timezone);
    const system = `${ASSISTANT_SYSTEM}\n\nCURRENT USER DATA:\n${context}`;
    const model = getGeminiModel(user.id);

    let reply: string;
    try {
      reply = await callGemini(model, messages, system);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gemini request failed";
      if (message.includes("not configured")) return fail(message, 503);
      console.error("[ai]", message);
      return fail("The AI assistant is temporarily unavailable. Please try again.", 502);
    }

    return ok({ reply, model });
  } catch (error) {
    return handleError(error);
  }
}
