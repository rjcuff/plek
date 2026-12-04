import { CopyButton } from "@/components/motion/copy-button";
import { SETUP_LINE } from "@/lib/catalog";

/** The one line people paste into their agent. */
export function SetupLine() {
  return (
    <div className="flex max-w-xl items-center gap-2 rounded-lg bg-card py-1.5 pl-4 pr-1.5 shadow-[0_0_0_1px_var(--border-strong)]">
      <code className="scrollbar-hide min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-sm">{SETUP_LINE}</code>
      <CopyButton value={SETUP_LINE} label="Copy" />
    </div>
  );
}
