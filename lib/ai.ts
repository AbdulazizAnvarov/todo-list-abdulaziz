import { addDays, dateKeyInTz } from "@/lib/dates";
import { getPreferences, listCheckIns, listGoals, listHabits, listHabitCompletions, listTasks } from "@/lib/repository";
import { goalProgress, habitRateForRange, weeklyProductivityScore } from "@/lib/analytics";
import type { Goal, Habit, Task } from "@/lib/types";

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(userId: string, limit = 20, windowMs = 600_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(userId);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(userId, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

export function getGeminiModel(userId: string): string {
  return getPreferences(userId).geminiModel || process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export function buildProductivityContext(userId: string, tz = "Asia/Tashkent"): string {
  const today = dateKeyInTz(tz);
  const tasks = listTasks(userId);
  const habits = listHabits(userId);
  const goals = listGoals(userId);
  const completions = listHabitCompletions(userId);
  const checkins = listCheckIns(userId);
  const score = weeklyProductivityScore(tasks, habits, completions, goals, checkins, today, tz);

  const open = tasks.filter((t) => t.status !== "completed");
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const todayTasks = open.filter((t) => t.dueDate === today || t.startDate === today);
  const upcoming = open
    .filter((t) => t.dueDate && t.dueDate > today)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    .slice(0, 8);
  const recentDone = tasks
    .filter((t) => t.status === "completed" && t.completedAt)
    .sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1))
    .slice(0, 6);

  const lines: string[] = [];
  lines.push(`Today is ${today}.`);
  lines.push(`Weekly productivity score: ${score}/100.`);
  lines.push(
    `Tasks: ${tasks.length} total, ${tasks.filter((t) => t.status === "completed").length} completed, ${open.length} open, ${overdue.length} overdue.`
  );

  lines.push("");
  lines.push("TODAY'S TASKS:");
  if (!todayTasks.length) lines.push("- (none scheduled for today)");
  for (const t of todayTasks) {
    lines.push(`- ${t.title} [${t.priority} priority, ${t.status}] due ${t.dueDate ?? "n/a"}`);
  }

  lines.push("");
  lines.push("OVERDUE TASKS:");
  if (!overdue.length) lines.push("- (none)");
  for (const t of overdue.slice(0, 10)) {
    lines.push(`- ${t.title} [${t.priority}] was due ${t.dueDate}`);
  }

  lines.push("");
  lines.push("UPCOMING TASKS (next deadlines):");
  if (!upcoming.length) lines.push("- (none)");
  for (const t of upcoming) {
    lines.push(`- ${t.title} due ${t.dueDate} [${t.priority}]`);
  }

  lines.push("");
  lines.push("RECENTLY COMPLETED:");
  if (!recentDone.length) lines.push("- (none)");
  for (const t of recentDone) lines.push(`- ${t.title}`);

  const weekFrom = addDays(today, -6);
  const monthStart = `${today.slice(0, 7)}-01`;
  lines.push("");
  lines.push("HABITS:");
  for (const h of habits) {
    const doneToday = completions.some((c) => c.habitId === h.id && c.date === today);
    const weekRate = habitRateForRange([h], completions, weekFrom, today);
    const monthRate = habitRateForRange([h], completions, monthStart, today);
    lines.push(
      `- ${h.name}: ${doneToday ? "done today" : "not done today"}; 7-day consistency ${weekRate}%; monthly ${monthRate}%`
    );
  }
  if (!habits.length) lines.push("- (no habits configured)");

  lines.push("");
  lines.push("GOALS:");
  for (const g of goals.slice(0, 10)) {
    const milestonesDone = g.milestones.filter((m) => m.completedAt).length;
    lines.push(
      `- ${g.title} (${g.period}, ${g.status}): ${g.currentValue}/${g.targetValue} = ${goalProgress(g)}%; milestones ${milestonesDone}/${g.milestones.length}; target ${g.targetDate ?? "n/a"}`
    );
  }
  if (!goals.length) lines.push("- (no goals configured)");

  const recentCheckins = checkins.slice(0, 7);
  lines.push("");
  lines.push("WELLNESS (last 7 check-ins):");
  if (!recentCheckins.length) lines.push("- (no check-ins recorded)");
  for (const c of recentCheckins) {
    lines.push(
      `- ${c.date}: mood ${c.mood ?? "-"}/5, energy ${c.energy ?? "-"}/5, stress ${c.stress ?? "-"}/5, sleep ${c.sleepHours ?? "-"}h`
    );
  }

  return lines.join("\n");
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function callGemini(
  model: string,
  messages: ChatMessage[],
  systemInstruction: string
): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      generationConfig: { temperature: 0.6, maxOutputTokens: 1200 },
    }),
    signal: controller.signal,
  });
  clearTimeout(timeout);

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Gemini request failed (${response.status}). ${detail.slice(0, 300)}`);
  }

  const json = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
}

export const ASSISTANT_SYSTEM = `You are the AI productivity coach inside a personal productivity app.
You receive the user's REAL tasks, habits, goals and wellness check-ins as context.
Be concise, specific and actionable. Prefer short bullet lists and concrete next steps.
Never invent tasks, numbers or habits that are not in the context.
When the user asks for a plan, build it from their actual open tasks and habits.
If data is missing, say so and suggest what to track.
Keep answers under 250 words unless a detailed plan is explicitly requested.`;
