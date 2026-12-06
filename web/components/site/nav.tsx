"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { GetKeyButton } from "./get-key";

const LINKS = [
  { href: "/connectors/", label: "Connectors" },
  { href: "/use-cases/", label: "Use cases" },
  { href: "/guides/", label: "Guides" },
  { href: "/quickstart/", label: "Quickstart" },
  { href: "/compare/", label: "Compare" },
  { href: "/#pricing", label: "Pricing" },
];

export function Nav() {
  const path = usePathname();
  // The menu remembers the page it was opened on, so it closes by itself on any navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const close = () => setOpenOn(null);

  // While the drawer is open: the page behind it doesn't scroll, and Escape closes it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-6 px-5 md:h-[72px] md:px-8">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={path === link.href ? "page" : undefined}
              className={cn(
                "hidden rounded-md px-3 py-1.5 text-[15px] text-muted-foreground transition-colors hover:text-foreground md:block",
                path === link.href && "text-foreground",
              )}
            >
              {link.label}
            </Link>
          ))}
          <span className="ml-3">
            <GetKeyButton>Start free</GetKeyButton>
          </span>
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpenOn(path)}
            className="-mr-2 grid h-10 w-10 place-items-center rounded-md md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </nav>
      </div>

    </header>

    {/* Phone menu: a drawer from the right. Outside the header, whose blur would trap a fixed element. */}
    {/* Always mounted so it can slide out as well as in; inert while closed. */}
    <div className={cn("fixed inset-0 z-50 md:hidden", !open && "pointer-events-none")} inert={!open}>
      <div
        className={cn("absolute inset-0 bg-foreground/30 transition-opacity duration-200", open ? "opacity-100" : "opacity-0")}
        onClick={close}
      />
      <nav
        aria-label="Menu"
        className={cn(
          "absolute inset-y-0 right-0 flex w-[84%] max-w-[360px] flex-col border-l border-border bg-background px-6 pb-8 pt-4",
          "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-12 items-center justify-between">
          <Logo />
          <button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid h-10 w-10 place-items-center rounded-md">
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="mt-8 grid gap-1">
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={close}
                className={cn(
                  "flex items-center justify-between border-b border-border py-4 text-2xl tracking-tight",
                  path === link.href ? "text-foreground" : "text-foreground/80",
                )}
              >
                {link.label}
                <ArrowUpRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto grid gap-4">
          <div onClick={close} className="[&>button]:w-full">
            <GetKeyButton size="lg">Start free</GetKeyButton>
          </div>
          <div className="flex justify-between font-mono text-xs text-muted-foreground">
            <a href="https://github.com/rjcuff/plek">GitHub</a>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </div>
        </div>
      </nav>
    </div>
    </>
  );
}
