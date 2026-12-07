"use client";

import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/motion/button";
import { CopyButton } from "@/components/motion/copy-button";
import { SETUP_LINE } from "@/lib/catalog";
import { Input } from "@/components/motion/input";
import { Modal } from "@/components/motion/modal";
import { toast } from "@/components/motion/toast";

// "Get a key" anywhere on the site opens this form. It posts the email to
// /v1/signup, and the plek API emails the key (new accounts get $1 of credit).

const GetKeyContext = createContext<() => void>(() => {});

export function useGetKey() {
  return useContext(GetKeyContext);
}

export function GetKeyProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    setSending(true);
    try {
      const response = await fetch("/v1/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 429) {
        toast.error("Key already sent", { description: body.hint ?? "Check your inbox, or try again in an hour." });
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      setOpen(false);
      toast.success("Check your inbox", { description: `Your key is on its way to ${body.sent_to ?? email}.` });
    } catch {
      toast.error("That didn't work", { description: "Check the email address and try again." });
    } finally {
      setSending(false);
    }
  }

  return (
    <GetKeyContext.Provider value={() => setOpen(true)}>
      {children}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Set up plek"
        description="Paste this line into Claude Code, Codex, Cursor or any agent. It installs plek and asks for your key."
      >
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-border-strong bg-muted py-1.5 pl-3 pr-1.5">
          <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[13px]">{SETUP_LINE}</code>
          <CopyButton value={SETUP_LINE} label="Copy" />
        </div>
        <p className="mt-5 text-sm text-muted-foreground">Your key comes by email, with $1 of free credit. No card needed.</p>
        <form onSubmit={submit} className="mt-3 grid gap-3">
          <Input name="email" type="email" required autoComplete="email" placeholder="you@company.com" aria-label="Email" />
          <div className="mt-1 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? "Sending…" : "Email me a key"}
            </Button>
          </div>
        </form>
      </Modal>
    </GetKeyContext.Provider>
  );
}

export function GetKeyButton({ size = "sm", children = "Get a key", className }: { size?: "sm" | "md" | "lg"; children?: ReactNode; className?: string }) {
  const openForm = useGetKey();
  return (
    <Button size={size} onClick={openForm} className={className}>
      {children}
    </Button>
  );
}
