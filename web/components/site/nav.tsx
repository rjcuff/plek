"use client";

import { ArrowRight, ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { GetKeyButton, useGetKey } from "./get-key";
import { GitHubIcon } from "./icons";

const GITHUB = "https://github.com/rjcuff/plek";
const LINKS = [
  { href: "/connectors/", label: "Connectors" },
  { href: "/use-cases/", label: "Use cases" },
  { href: "/guides/", label: "Guides" },
  { href: "/quickstart/", label: "Docs" },
];

/** The black "Start free" button: opens the set-up dialog. */
function StartFree() {
  const openSetup = useGetKey();
  return (
    <button
      type="button"
      onClick={openSetup}
      className="flex h-9 items-center gap-2 rounded-lg bg-foreground px-4 text-sm font-medium text-background transition-colors hover:bg-foreground/85"
    >
      Start free <ArrowRight className="h-3.5 w-3.5" />
    </button>
  );
}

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
    <header className="sticky top-0 z-40 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-5 md:px-12">
        <Logo />
        <div className="flex items-center gap-1">
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          <a href={GITHUB} className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-foreground/65 transition-colors hover:text-foreground">
            <GitHubIcon className="h-3.5 w-3.5" />
            Repo
          </a>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={path === link.href ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm text-foreground/65 transition-colors hover:text-foreground",
                path === link.href && "text-foreground",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-2 flex items-center gap-2">
          <Link href="/topup/" className="hidden rounded-md px-3 py-1.5 text-sm text-foreground/65 transition-colors hover:text-foreground md:block">
            Add credit
          </Link>
          <StartFree />
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpenOn(path)}
            className="-mr-2 grid h-10 w-10 place-items-center rounded-md md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
        </div>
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
          {[...LINKS, { href: "/compare/", label: "Compare" }, { href: "/topup/", label: "Add credit" }].map((link) => (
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
