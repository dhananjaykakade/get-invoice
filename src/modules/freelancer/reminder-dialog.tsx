"use client";

import { Button, Callout, Dialog } from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import type { ReminderPreview, ReminderState } from "./reminder-message";

const errorMessages: Record<string, string> = {
  AUTH_REQUIRED: "Your session ended. Sign in again to send a reminder.",
  DOCUMENT_NOT_FOUND: "This invoice is no longer available.",
  INVOICE_PAID: "This invoice is paid. A reminder is no longer available.",
  REMINDER_MISSING_EMAIL: "This saved invoice has no client email address.",
  REMINDER_MAIL_UNAVAILABLE: "Reminder email is not configured for this workspace.",
  REMINDER_RECENT: "A reminder was already attempted for this invoice in the past 24 hours.",
  REMINDER_RATE_LIMIT: "You have reached the hourly reminder limit. Try again later.",
};

export function ReminderDialog({ id, number, onSent }: { id: string; number: string; onSent: () => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<ReminderPreview | null>(null);
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const requestKey = useRef<string | null>(null);
  const active = useRef(false);
  const url = `/api/freelancer/documents/${id}/reminder`;

  useEffect(() => {
    if (!open || requestKey.current) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) setNotice(errorMessages[result.error?.code] ?? "The reminder could not load. Close it and try again.");
        else setMessage(result.message);
      } catch {
        if (!controller.signal.aborted) setNotice("The reminder could not load. Close it and try again.");
      }
    }
    void load();
    return () => controller.abort();
  }, [open, url]);

  async function send() {
    if (active.current || !message || unconfirmed) return;
    active.current = true;
    setSending(true);
    setNotice("");
    requestKey.current ??= crypto.randomUUID();

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: requestKey.current }),
      });
      const result = await response.json();

      if (!response.ok) {
        const code = result.error?.code;
        if (errorMessages[code]) {
          setNotice(errorMessages[code]);
          setMessage(null);
          setChecking(false);
          requestKey.current = null;
        } else {
          setNotice("Sending could not be confirmed. Retry this reminder to check its status.");
          setChecking(true);
        }
        return;
      }

      const state: ReminderState = result.state;
      if (state === "sent") {
        requestKey.current = null;
        setChecking(false);
        setOpen(false);
        onSent();
      } else if (state === "failed") {
        requestKey.current = null;
        setChecking(false);
        setNotice("The mail service rejected the reminder. You can try again.");
      } else if (state === "pending") {
        setChecking(true);
        setNotice("The previous request is still sending. Try again in a moment.");
      } else {
        setChecking(false);
        setUnconfirmed(true);
        setNotice("The mail service could not confirm whether the reminder was sent.");
      }
    } catch {
      setNotice("Sending could not be confirmed. Retry this reminder to check its status.");
      setChecking(true);
    } finally {
      active.current = false;
      setSending(false);
    }
  }

  return <Dialog.Root open={open} onOpenChange={(next) => {
    if (active.current) return;
    if (next && !requestKey.current) {
      setMessage(null);
      setNotice("");
      setUnconfirmed(false);
    }
    setOpen(next);
  }}>
    <Dialog.Trigger><Button type="button" variant="ghost">Remind client</Button></Dialog.Trigger>
    <Dialog.Content className="freelancer-reminder-dialog" maxWidth="520px" aria-busy={sending || (!message && !notice)}>
      <Dialog.Title>Send payment reminder</Dialog.Title>
      <Dialog.Description className="form-intro">Review the email for invoice {number} before sending.</Dialog.Description>
      {!message && !notice && <div className="skeleton freelancer-reminder-loading" role="status" aria-label="Loading reminder" />}
      {message && <>
        <dl className="freelancer-reminder-address">
          <div><dt>To</dt><dd>{message.to}</dd></div>
          <div><dt>Subject</dt><dd>{message.subject}</dd></div>
        </dl>
        <div className="freelancer-reminder-message">{message.text}</div>
      </>}
      {notice && <Callout.Root color="amber" role="alert"><Callout.Text>{notice}</Callout.Text></Callout.Root>}
      <div className="freelancer-reminder-actions">
        <Dialog.Close><Button type="button" variant="outline" color="gray" disabled={sending}>{message && !unconfirmed ? "Cancel" : "Close"}</Button></Dialog.Close>
        {message && !unconfirmed && <Button type="button" className="freelancer-reminder-send" disabled={sending} onClick={() => void send()}>
          {sending ? "Sending…" : checking ? "Retry reminder" : "Send reminder"}
        </Button>}
      </div>
    </Dialog.Content>
  </Dialog.Root>;
}
