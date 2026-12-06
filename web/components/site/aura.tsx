import { cn } from "@/lib/utils";

/**
 * Soft color clouds that drift slowly behind a section. Put it inside a parent with
 * "relative isolate". Warm sand and a little sky: plek's own tones, kept faint.
 */
export function Aura({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      <div className={cn("aura absolute left-1/2 top-1/2 h-[120%] w-[120%]", dark ? "aura-dark" : "aura-light")} />
    </div>
  );
}
