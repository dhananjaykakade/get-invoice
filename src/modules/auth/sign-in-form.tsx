"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sendAuthRequest } from "./browser";
import { codeLength, emailMaxLength, parseCode, parseEmail, resendDelaySeconds } from "./validation";

type Pending = "send" | "resend" | "verify";

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState(false);
  const [resent, setResent] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const operation = useRef<Pending | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (confirming) input.current?.focus();
  }, [confirming]);

  useEffect(() => {
    if (!resendAt || !confirming) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1_000));
      setSeconds(remaining);
      if (remaining === 0) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [confirming, resendAt]);

  function clearFeedback() {
    setError("");
    setFieldError(false);
    setResent(false);
  }

  function begin(action: Pending) {
    operation.current = action;
    setPending(action);
    clearFeedback();
  }

  function finish() {
    operation.current = null;
    setPending(null);
  }

  function markField(message: string) {
    setError(message);
    setFieldError(true);
    input.current?.focus();
  }

  async function sendCode(resend = false) {
    if (operation.current || (resend && seconds > 0)) return;
    const address = parseEmail(email);
    if (!address) {
      markField("Enter a valid work email address.");
      return;
    }

    begin(resend ? "resend" : "send");
    const failure = await sendAuthRequest("code", { email: address }, "We couldn’t request a code. Please try again.");
    if (failure) {
      setError(failure.message);
    } else {
      setEmail(address);
      setResendAt(Date.now() + resendDelaySeconds * 1_000);
      setSeconds(resendDelaySeconds);
      setConfirming(true);
      setResent(resend);
      if (resend) input.current?.focus();
    }
    finish();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current) return;
    if (!confirming) {
      await sendCode();
      return;
    }
    if (!parseCode(code)) {
      markField(`Enter the ${codeLength}-digit code.`);
      return;
    }

    begin("verify");
    const failure = await sendAuthRequest("verify", { email, code }, "We couldn’t sign you in. Please try again.");
    if (!failure) {
      router.replace("/workspace");
      router.refresh();
      return;
    }
    finish();
    if (failure.code === "INVALID_CODE") markField(failure.message);
    else setError(failure.message);
  }

  function changeEmail() {
    if (operation.current) return;
    clearFeedback();
    setCode("");
    setConfirming(false);
    requestAnimationFrame(() => input.current?.focus());
  }

  const hint = confirming ? "code-help" : undefined;
  const describedBy = [hint, error ? "sign-in-feedback" : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <section className="sign-in-content" aria-labelledby="sign-in-title">
      <h1 id="sign-in-title">{confirming ? "Check your email" : "Sign in to your workspace"}</h1>
      {confirming ? (
        <p className="form-intro" id="code-help">
          If <strong>{email}</strong> has access, a code will arrive shortly. Enter it below to continue.
        </p>
      ) : (
        <p className="form-intro">Use the work email address your agency set up for you.</p>
      )}
      <form className="auth-form" method="post" onSubmit={submit} noValidate aria-busy={!!pending}>
        <div className="field">
          <label htmlFor={confirming ? "sign-in-code" : "work-email"}>
            {confirming ? "Sign-in code" : "Work email"}
          </label>
          {confirming ? (
            <input key="code" ref={input} id="sign-in-code" className="code-input" name="code" type="text"
              value={code} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code"
              aria-invalid={fieldError} aria-describedby={describedBy} required readOnly={!!pending}
              onChange={(event) => { setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, codeLength)); clearFeedback(); }} />
          ) : (
            <input key="email" ref={input} id="work-email" name="email" type="email" value={email}
              placeholder="you@agency.com" autoComplete="username" maxLength={emailMaxLength}
              aria-invalid={fieldError} aria-describedby={describedBy} required readOnly={!!pending}
              onChange={(event) => { setEmail(event.target.value); clearFeedback(); }} />
          )}
        </div>
        {error && <p id="sign-in-feedback" className="notice notice-error" role="alert">{error}</p>}
        <button className="button-primary" type="submit" disabled={!!pending}>
          {(pending === "send" || pending === "verify") && <span className="spinner" aria-hidden="true" />}
          {pending === "send" ? "Requesting code…" : pending === "verify" ? "Signing in…" : confirming ? "Sign in" : "Email me a code"}
        </button>
        {confirming && (
          <div className="code-actions">
            <button className="button-text" type="button" onClick={changeEmail} disabled={!!pending}>Change email</button>
            <button className="button-text" type="button" onClick={() => void sendCode(true)} disabled={!!pending || seconds > 0}>
              {pending === "resend" ? "Requesting code…" : seconds > 0 ? `Resend in ${seconds}s` : "Resend code"}
            </button>
          </div>
        )}
        {resent && <p className="notice notice-success" role="status">Code requested. Check your inbox and spam folder.</p>}
      </form>
      <p className="sign-in-help"><strong>Need access?</strong> Contact your agency administrator.</p>
    </section>
  );
}
