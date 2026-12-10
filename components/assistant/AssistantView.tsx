"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowUp, Bot, CheckCircle2, KeyRound, Loader2, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { apiFetch, cn } from "@/lib/client";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ChatMessage } from "@/lib/ai";

const SUGGESTIONS = [
  "Analyze my productivity this week",
  "What are my three most important tasks today?",
  "Which habits am I struggling to maintain?",
  "What percentage of my monthly goals have I completed?",
  "Create a realistic plan for tomorrow",
  "Suggest improvements based on my actual performance",
];

export function AssistantView() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ configured: boolean; model: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ configured: boolean; model: string }>("/api/ai/status")
      .then(setStatus)
      .catch(() => setStatus({ configured: false, model: "gemini-2.5-flash" }));
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || loading) return;
    setError(null);
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const result = await apiFetch<{ reply: string; model: string }>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ messages: next }),
      });
      setMessages([...next, { role: "assistant", content: result.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant is unavailable.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <div className="glass-card flex h-[calc(100vh-13rem)] min-h-[520px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg accent-gradient text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">AI Coach</p>
                <p className="text-[11px] text-muted">
                  {status ? (status.configured ? `Connected · ${status.model}` : "Not configured") : "Checking connection..."}
                </p>
              </div>
            </div>
            <Link
              href="/settings"
              className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:border-linestrong hover:text-ink"
            >
              <KeyRound className="h-3 w-3" /> Settings
            </Link>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {status && !status.configured && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                <p className="font-semibold">Gemini is not connected</p>
                <p className="mt-1 text-amber-200/80">
                  Add <code className="rounded bg-black/20 px-1">GEMINI_API_KEY</code> to{" "}
                  <code className="rounded bg-black/20 px-1">.env.local</code> and restart the server. The key stays on the
                  server and is never exposed to the browser.
                </p>
              </div>
            )}

            {messages.length === 0 && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl accent-gradient text-white shadow-glow">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">Ask your productivity coach</h3>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                  The assistant reads your real tasks, habits, goals and check-ins, then gives specific advice.
                </p>
                <div className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.slice(0, 4).map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-xl border border-line bg-soft/40 px-3 py-2.5 text-left text-xs text-muted transition-all hover:border-teal-500/30 hover:bg-teal-500/5 hover:text-ink"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("flex gap-3", message.role === "user" && "flex-row-reverse")}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    message.role === "assistant"
                      ? "accent-gradient text-white"
                      : "border border-line bg-soft text-muted"
                  )}
                >
                  {message.role === "assistant" ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </span>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                    message.role === "assistant"
                      ? "border border-line bg-soft/60 text-ink"
                      : "accent-gradient text-white"
                  )}
                >
                  {message.role === "assistant" ? <RichText text={message.content} /> : <p>{message.content}</p>}
                </div>
              </motion.div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full accent-gradient text-white">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl border border-line bg-soft/60 px-4 py-3 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking about your data...
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="border-t border-line p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask about your tasks, habits, goals or plan your day..."
                rows={2}
                className="field min-h-[44px] flex-1 resize-none"
                aria-label="Message the AI assistant"
              />
              <Button type="submit" size="icon" className="h-11 w-11" disabled={!input.trim() || loading} aria-label="Send message">
                <ArrowUp className="h-4 w-4" />
              </Button>
            </form>
            <p className="mt-2 text-center text-[10px] text-muted">
              AI can make mistakes. Answers are based on your saved data.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold">Try asking</h3>
          <p className="mt-0.5 text-xs text-muted">Prompts built around your workspace.</p>
          <div className="mt-4 space-y-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-soft/30 px-3 py-2.5 text-left text-xs text-muted transition-all hover:border-teal-500/30 hover:bg-teal-500/5 hover:text-ink"
              >
                {s}
                <ArrowUp className="h-3 w-3 shrink-0 -rotate-45" />
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold">What the coach can see</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              Open, completed and overdue tasks with priorities
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              Habit consistency, streaks and today&apos;s check-offs
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              Goal progress, milestones and target dates
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              Recent mood, energy, stress and sleep check-ins
            </li>
          </ul>
          <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
            Your data is sent to Google Gemini only when you send a message. The API key is stored server-side.
          </p>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold">Connection</h3>
          <div className="mt-3 flex items-center gap-2 text-xs">
            {status?.configured ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-accent" />
                <span className="text-ink">Gemini configured</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-accent-amber" />
                <span className="text-muted">Waiting for API key</span>
              </>
            )}
          </div>
          <Link href="/settings" className="mt-3 block text-xs font-medium text-accent hover:underline">
            Open AI settings →
          </Link>
        </div>
      </div>
    </div>
  );
}

function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];

  const flush = () => {
    if (!list.length) return;
    blocks.push(
      <ul key={`list-${blocks.length}`} className="my-2 space-y-1.5">
        {list.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-teal-bright" />
            <span>{inline(item)}</span>
          </li>
        ))}
      </ul>
    );
    list = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      continue;
    }
    if (/^[-*•]\s+/.test(trimmed)) {
      list.push(trimmed.replace(/^[-*•]\s+/, ""));
      continue;
    }
    flush();
    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push(
        <p key={`h-${blocks.length}`} className="mt-3 font-semibold text-ink">
          {inline(trimmed.replace(/^#{1,3}\s+/, ""))}
        </p>
      );
    } else {
      blocks.push(<p key={`p-${blocks.length}`}>{inline(trimmed)}</p>);
    }
  }
  flush();

  return <div className="space-y-1">{blocks}</div>;
}

function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="rounded bg-black/10 px-1 py-0.5 text-[11px] dark:bg-white/10">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
