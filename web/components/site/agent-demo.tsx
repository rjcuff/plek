"use client";

import { Terminal } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { TodoList, type TodoItem, type TodoStatus } from "@/components/motion/todo-list";
import { ToolChip } from "@/components/motion/tool-chip";

// An example agent session, played one step at a time. The numbers are a
// made-up example run, not live data; the page says so under the panel.

const STEPS = [
  { label: "Find roofers in Dallas, TX", meta: "412 places", tool: "plek search_places" },
  { label: "Read each website for emails", meta: "238 with email", tool: "plek get_leads" },
  { label: "Verify the emails", meta: "201 valid", tool: "plek verify" },
  { label: "Write roofers.csv", meta: "201 rows", tool: "write_file" },
];
const TICK_MS = 1400;

function statusOf(step: number, index: number): TodoStatus {
  if (index < step) return "done";
  if (index === step) return "active";
  return "pending";
}

export function AgentDemo() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduce) return;
    // Run through the steps, hold on the finished state, then start again.
    const timer = setInterval(() => setTick((t) => (t >= STEPS.length + 2 ? 0 : t + 1)), TICK_MS);
    return () => clearInterval(timer);
  }, [reduce]);

  // With reduced motion, show the finished run and don't animate.
  const step = reduce ? STEPS.length : tick;

  const items: TodoItem[] = STEPS.map((s, i) => ({
    id: s.label,
    label: s.label,
    status: statusOf(step, i),
    meta: i < step ? s.meta : undefined,
  }));
  const finished = step >= STEPS.length;

  return (
    <div className="w-full max-w-md rounded-xl bg-card shadow-[0_0_0_1px_var(--border-strong),0_8px_24px_-12px_rgb(0_0_0/0.18)]">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-xs text-muted-foreground">
        <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
        Claude Code <span className="text-border-strong">·</span> ~/leads
      </div>
      <div className="grid gap-3 p-4">
        <p className="font-mono text-[13px] leading-relaxed">
          <span className="text-accent">&gt;</span> Find roofers in Dallas with verified emails and save them to roofers.csv
        </p>
        <div className="flex min-h-7 flex-wrap gap-1.5">
          {STEPS.slice(0, Math.min(step + 1, STEPS.length)).map((s, i) => (
            <ToolChip key={s.tool} label={s.tool} status={i < step ? "done" : "running"} />
          ))}
        </div>
        <TodoList title="Plan" items={items} />
        <p className="h-5 font-mono text-[13px] text-muted-foreground">
          {finished ? (
            <>
              <span className="text-success">✓</span> roofers.csv · 201 leads · cost $1.78
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
