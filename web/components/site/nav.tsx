"use client";

import { ArrowUpRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { GetKeyButton } from "./get-key";

const LINKS = [
  { href: "/catalog/", label: "Catalog" },
  { href: "/use-cases/", label: "Use cases" },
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
    <header className="sticky top-0 z-40 bg-background/90 backdrop-blur">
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
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <motion.div
            className="absolute inset-0 bg-foreground/30"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
          <motion.nav
            aria-label="Menu"
            className="absolute inset-y-0 right-0 flex w-[84%] max-w-[360px] flex-col border-l border-border bg-background px-6 pb-8 pt-4"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
          >
            <div className="flex h-12 items-center justify-between">
              <Logo />
              <button type="button" aria-label="Close menu" onClick={close} className="-mr-2 grid h-10 w-10 place-items-center rounded-md">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-8 grid gap-1">
              {LINKS.map((link, i) => (
                <motion.li
                  key={link.href}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.04, duration: 0.25 }}
                >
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
                </motion.li>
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
          </motion.nav>
        </div>
      ) : null}
    </AnimatePresence>
    </>
  );
}
