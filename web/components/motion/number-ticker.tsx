"use client";
// easeui.dev/components/motion/number-ticker

import { cn } from "@/lib/utils";

export interface NumberTickerProps {
  /** The number to display. Changing it rolls each digit to its new value. */
  value: number;
  /** Formats the number before it is split into characters. Default: grouped with commas. */
  format?: (value: number) => string;
  className?: string;
}

const defaultFormat = (value: number) => Math.round(value).toLocaleString("en-US");

/**
 * A number that rolls to a new value like an odometer: each character that
 * changes slides up into place (CSS only: a new key remounts the character).
 * Characters keep their slot counting from the right, so a comma or a new
 * leading digit never disturbs the ones already on screen.
 */
export function NumberTicker({ value, format = defaultFormat, className }: NumberTickerProps) {
  const text = format(value);
  const characters = text.split("");

  return (
    <span className={cn("inline-flex tabular-nums", className)}>
      <span aria-hidden="true" className="inline-flex">
        {characters.map((char, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the key is distance from the right edge, stable as digits are added.
            key={characters.length - index}
            className="relative inline-block overflow-hidden"
          >
            <span className="invisible">{char}</span>
            <span key={char} className="tick-in absolute inset-0">
              {char}
            </span>
          </span>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
