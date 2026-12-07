import "server-only";

import nodemailer from "nodemailer";
import { z } from "zod";
import type { ReminderPreview, ReminderState } from "./reminder-message";

type Delivery = (message: ReminderPreview, replyTo: string) => Promise<Exclude<ReminderState, "pending">>;
const email = z.email();

function localUrl(value: string | undefined) {
  if (!value) return;
  const url = URL.parse(value);
  if (url?.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) return url.origin;
}

export function getReminderDelivery(): Delivery | undefined {
  const smtp = process.env.REMINDER_SMTP_URL;
  const mailpit = localUrl(process.env.REMINDER_MAILPIT_URL);
  if (!smtp && mailpit && localUrl(process.env.APP_ORIGIN)) {
    return async (message, replyTo) => {
      const response = await fetch(`${mailpit}/api/v1/send`, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(8_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          From: { Email: "reminders@getinvoice.test" }, To: [{ Email: message.to }],
          Subject: message.subject, Text: message.text,
          ...(email.safeParse(replyTo).success && { ReplyTo: [{ Email: replyTo }] }),
        }),
      });
      await response.body?.cancel();
      return response.ok ? "sent" : [400, 401, 403, 404, 422].includes(response.status) ? "failed" : "unconfirmed";
    };
  }

  const from = email.safeParse(process.env.REMINDER_FROM);
  const url = smtp && URL.parse(smtp);
  if (!from.success || !url || !url.hostname || !["smtp:", "smtps:"].includes(url.protocol)) return;
  const secure = url.protocol === "smtps:";
  const transport = nodemailer.createTransport({
    host: url.hostname.replace(/^\[|\]$/g, ""), port: url.port ? Number(url.port) : secure ? 465 : 587, secure,
    requireTLS: !secure, connectionTimeout: 8_000, greetingTimeout: 8_000, socketTimeout: 10_000, dnsTimeout: 8_000,
    disableFileAccess: true, disableUrlAccess: true,
    auth: url.username ? { user: decodeURIComponent(url.username), pass: decodeURIComponent(url.password) } : undefined,
  });
  return async (message, replyTo) => {
    try {
      const result = await transport.sendMail({
        ...message, from: from.data, ...(email.safeParse(replyTo).success && { replyTo }),
      });
      return result.accepted.length === 1 ? "sent" : "failed";
    } catch (error) {
      const responseCode = (error as { responseCode?: number }).responseCode;
      return typeof responseCode === "number" && responseCode >= 400 && responseCode < 600 ? "failed" : "unconfirmed";
    }
  };
}
