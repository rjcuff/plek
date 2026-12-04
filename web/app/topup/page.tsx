"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/motion/button";
import { Input } from "@/components/motion/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { toast } from "@/components/motion/toast";
import { PageHead } from "@/components/site/section";
import { useGetKey } from "@/components/site/get-key";
import { PRICE } from "@/lib/catalog";

const AMOUNTS = ["10", "25", "50", "100"];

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
    <>
      <PageHead title="Add credit." intro="Pay with a card through Stripe. Credit never expires, and you only spend it on results." />
      <form onSubmit={submit} className="mx-auto mt-12 grid max-w-md gap-5 rounded-2xl border border-border-strong bg-card p-6">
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
    </>
  );
}
