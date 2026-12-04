"use client";

import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/motion/button";
import { Input } from "@/components/motion/input";
import { Modal } from "@/components/motion/modal";
import { Textarea } from "@/components/motion/textarea";
import { toast } from "@/components/motion/toast";

// Until sign-up and Stripe exist, "Get a key" saves an email (POST /waitlist on the plek API).

const WaitlistContext = createContext<() => void>(() => {});

export function useWaitlist() {
  return useContext(WaitlistContext);
}

export function WaitlistProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setSaving(true);
    try {
      const response = await fetch("/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      setOpen(false);
      toast.success("You're on the list", { description: "We'll email your key with $1 of free credit." });
    } catch {
      toast.error("That didn't save", { description: "Check the email address and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <WaitlistContext.Provider value={() => setOpen(true)}>
      {children}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Get a plek key"
        description="We're letting people in a few at a time. Leave your email and we'll send a key with $1 of free credit."
      >
        <form id="waitlist" onSubmit={submit} className="mt-4 grid gap-3">
          <Input name="email" type="email" required autoComplete="email" placeholder="you@company.com" aria-label="Email" />
          <Textarea name="use_case" placeholder="What will your agent look for? (optional)" aria-label="What you'll use plek for" />
          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Join the list"}
            </Button>
          </div>
        </form>
      </Modal>
    </WaitlistContext.Provider>
  );
}

export function GetKeyButton({ size = "sm", children = "Get a key" }: { size?: "sm" | "md" | "lg"; children?: ReactNode }) {
  const openWaitlist = useWaitlist();
  return (
    <Button size={size} onClick={openWaitlist}>
      {children}
    </Button>
  );
}
