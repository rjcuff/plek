"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/motion/button";
import { Input } from "@/components/motion/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { toast } from "@/components/motion/toast";
import { PageHead } from "@/components/site/section";
import { useGetKey } from "@/components/site/get-key";
import { PRICE } from "@/lib/catalog";
import { Lock } from "lucide-react";

const AMOUNTS = ["10", "25", "50", "100"];

// Each line is true of the code: see accounts.py, billing.py and api.py.
const SAFETY = [
  "Your key goes over HTTPS to plek's own server, only to start the payment. This page doesn't save it.",
  "plek stores only a SHA-256 fingerprint of each key, never the key itself.",
  "Stripe takes your card. plek never sees card details.",
  "No trackers or third-party scripts run on this site.",
];

// The key goes straight to the plek API (POST /v1/topup), which answers with
// a Stripe Checkout link. Stripe takes the card; the credit lands by webhook.
export default function TopupPage() {
  const [amount, setAmount] = useState("25");
  const [sending, setSending] = useState(false);
  const openGetKey = useGetKey();
  const openPlaces = Math.floor((Number(amount) * 1_000_000) / PRICE.open).toLocaleString("en-US");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get("key") ?? "").trim();
    setSending(true);
    try {
      const response = await fetch("/v1/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Plek-Token": key },
        body: JSON.stringify({ amount_usd: Number(amount) }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) throw new Error("That key wasn't recognized.");
      if (!response.ok) throw new Error(body.hint ?? "Payments aren't working right now.");
      window.location.href = body.url;
    } catch (error) {
      toast.error("Couldn't start the payment", { description: (error as Error).message });
      setSending(false);
    }
  }

  return (
    <div className="pb-20 md:pb-28">
      <PageHead title="Add credit." intro="Pay with a card through Stripe. Credit never expires, and you only spend it on results." />
      <form onSubmit={submit} className="mx-5 mt-12 grid max-w-md gap-5 sm:mx-auto rounded-2xl border border-border-strong bg-card p-6">
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Your API key</span>
          <Input name="key" type="password" required autoComplete="off" placeholder="plek_..." aria-label="API key" />
        </label>
        <div className="grid gap-2 text-sm">
          <span className="font-medium">Amount</span>
          <Tabs value={amount} onValueChange={setAmount} variant="segment">
            <TabsList>
              {AMOUNTS.map((a) => (
                <TabsTrigger key={a} value={a}>
                  ${a}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <span className="text-muted-foreground">About {openPlaces} open-data places, or fewer Google Maps leads.</span>
        </div>
        <Button type="submit" disabled={sending}>
          {sending ? "Opening Stripe…" : `Pay $${amount}`}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          No key yet?{" "}
          <button type="button" className="link underline underline-offset-4" onClick={openGetKey}>
            Get one free
          </button>
        </p>
      </form>

      <section className="mx-5 mt-6 max-w-md rounded-2xl sm:mx-auto border border-border p-6 text-sm">
        <h2 className="flex items-center gap-2 font-medium">
          <Lock className="h-4 w-4" strokeWidth={1.8} /> How your key stays safe
        </h2>
        <ul className="mt-3 grid gap-2 text-muted-foreground">
          {SAFETY.map((line) => (
            <li key={line}>› {line}</li>
          ))}
        </ul>
        <p className="mt-4 text-muted-foreground">
          Think a key leaked? Run <code className="font-mono text-foreground">plek rotate</code>. Every key on your account stops working
          at once, and a new one goes to your email.
        </p>
      </section>
    </div>
  );
}
