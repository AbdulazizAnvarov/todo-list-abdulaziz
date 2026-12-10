import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function fail(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function handleError(error: unknown): NextResponse {
  if (error instanceof AuthError) return fail(error.message, 401);
  console.error("[api]", error);
  const message = error instanceof Error ? error.message : "Internal server error";
  return fail(message, 500);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function clampRange(from: string, to: string, maxDays = 366): { from: string; to: string } {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) {
    return { from: to, to };
  }
  if ((b - a) / 86400000 > maxDays) {
    return { from: new Date(b - maxDays * 86400000).toISOString().slice(0, 10), to };
  }
  return { from, to };
}
