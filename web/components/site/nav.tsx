"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { GetKeyButton } from "./waitlist";

const LINKS = [
  { href: "/catalog/", label: "Catalog" },
  { href: "/use-cases/", label: "Use cases" },
  { href: "/quickstart/", label: "Quickstart" },
  { href: "/compare/", label: "Compare" },
  { href: "/#pricing", label: "Pricing" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-5">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={path === link.href ? "page" : undefined}
              className={cn(
                "hidden rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground md:block",
                path === link.href && "text-foreground",
              )}
            >
              {link.label}
            </Link>
          ))}
          <span className="ml-2">
            <GetKeyButton>Start free</GetKeyButton>
          </span>
        </nav>
      </div>
    </header>
  );
}
