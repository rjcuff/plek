import Link from "next/link";

export function Pin({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 1.5c-4.6 0-8.3 3.6-8.3 8.1C3.7 15.8 12 22.5 12 22.5s8.3-6.7 8.3-12.9c0-4.5-3.7-8.1-8.3-8.1z" fill="var(--accent)" />
      <circle cx="12" cy="9.6" r="3.1" fill="var(--background)" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-mono text-[20px] font-medium tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-foreground">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
          <path d="M12 1.5c-4.6 0-8.3 3.6-8.3 8.1C3.7 15.8 12 22.5 12 22.5s8.3-6.7 8.3-12.9c0-4.5-3.7-8.1-8.3-8.1z" fill="var(--accent)" />
          <circle cx="12" cy="9.6" r="3.1" fill="var(--foreground)" />
        </svg>
      </span>
      plek
    </Link>
  );
}
