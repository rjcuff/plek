import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/catalog";
import { Mark } from "./logo";

const LINKS: [string, string][] = [
  ["Connectors", "/connectors/"],
  ["Docs", "/quickstart/"],
  ["Pricing", "/#pricing"],
  ["GitHub", "https://github.com/rjcuff/plek"],
  ["Terms", "/terms/"],
  ["Privacy", "/privacy/"],
  ["Support", `mailto:${SUPPORT_EMAIL}`],
];

/** One dark row: the mark on the left, a few links on the right. */
export function Footer() {
  return (
    <footer className="bg-night text-white">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-8 border-t border-white/10 px-6 py-12 md:flex-row md:items-center md:justify-between md:px-12">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 text-[15px] font-medium">
            <Mark className="h-[22px] w-[22px] [&_rect]:fill-white [&_path]:stroke-[#0b0c0b]" />
            plek
          </Link>
          <span className="font-mono text-xs text-white/50">© {new Date().getFullYear()} · 100% open source</span>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {LINKS.map(([label, href]) => (
            <li key={label}>
              {href.startsWith("/") && !href.startsWith("/#") ? (
                <Link className="text-white/65 transition-colors hover:text-white" href={href}>{label}</Link>
              ) : (
                <a className="text-white/65 transition-colors hover:text-white" href={href}>{label}</a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
