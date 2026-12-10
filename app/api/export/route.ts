import { requireUser } from "@/lib/auth";
import { dateKeyInTz } from "@/lib/dates";
import { handleError, ok } from "@/lib/api";
import { exportAllData, rawRows } from "@/lib/repository";
import { zipFiles } from "@/lib/zip";

export const dynamic = "force-dynamic";

function csv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const format = url.searchParams.get("format") || "json";
    const stamp = dateKeyInTz(user.timezone);

    if (format === "csv") {
      const files = [
        { name: "tasks.csv", content: csv(rawRows(user.id, "tasks")) },
        { name: "habits.csv", content: csv(rawRows(user.id, "habits")) },
        { name: "habit_completions.csv", content: csv(rawRows(user.id, "habit_completions")) },
        { name: "goals.csv", content: csv(rawRows(user.id, "goals")) },
        { name: "goal_milestones.csv", content: csv(rawRows(user.id, "goal_milestones")) },
        { name: "daily_checkins.csv", content: csv(rawRows(user.id, "daily_checkins")) },
      ];
      const zip = zipFiles(files);
      return new Response(new Uint8Array(zip), {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="productivity-os-${stamp}.zip"`,
        },
      });
    }

    const data = exportAllData(user.id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="productivity-os-${stamp}.json"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
