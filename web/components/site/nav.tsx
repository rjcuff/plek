"use client";

import { Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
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
  // The menu remembers the page it was opened on, so it closes by itself on any navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;

  return (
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
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpenOn(open ? null : path)}
            className="-mr-2 grid h-10 w-10 place-items-center rounded-md md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>
      </div>

      {/* Phone menu */}
      <AnimatePresence initial={false}>
        {open ? (
          <motion.nav
            aria-label="Menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden border-t border-border md:hidden"
          >
            <ul className="px-5 py-2">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpenOn(null)}
                    className={cn("block py-3 text-base", path === link.href ? "text-foreground" : "text-muted-foreground")}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
