import Link from "next/link";

/** The plek mark: a lowercase "p" whose bowl holds an orange place dot. Same drawing as public/plek-mark.svg. */
export function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="8" fill="var(--foreground)" />
      <path
        d="M10 26V13.5a6.5 6.5 0 1 1 6.5 6.5H13"
        fill="none"
        stroke="var(--background)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="13.5" r="2.6" fill="var(--accent)" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" aria-label="plek home" className="flex items-center gap-2 text-[15px] font-medium tracking-tight">
      <Mark className="h-[22px] w-[22px]" />
      plek
    </Link>
  );
}
