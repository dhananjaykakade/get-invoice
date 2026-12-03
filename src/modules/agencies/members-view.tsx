"use client";

import Link from "next/link";
import { Badge, Button, Callout, TextField } from "@radix-ui/themes";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { parseEmail, emailMaxLength } from "../auth/validation";
import type { Agency } from "../invoices/repository";
import type { AgencyMember, MembershipChange } from "./memberships";

const errors: Record<string, string> = {
  ACCOUNT_NOT_FOUND: "No eligible verified account matches that email. Check the address and try again.",
  MEMBER_REVOKED: "This account already has a revoked membership. Restore access from its row.",
  MEMBER_NOT_FOUND: "This member is no longer available. Reload the roster and try again.",
  OWNER_PROTECTED: "Owner access can’t be changed here.",
  OWNER_REQUIRED: "Only an agency owner can manage members.",
  AGENCY_NOT_FOUND: "You no longer have access to this agency.",
  AUTH_REQUIRED: "Sign in again to manage agency members.",
  RATE_LIMITED: "Too many requests. Try again in a minute.",
};

async function request<T>(path: string, change?: MembershipChange, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/invoices/${path}`, {
    signal,
    ...(change && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) }),
  });
  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.error?.code;
    throw new Error(errors[code] ?? "The workspace request failed. Try again.");
  }
  return response.json();
}

const failureText = (error: unknown) => error instanceof Error ? error.message : "The workspace request failed. Try again.";

export function AgencyMembers() {
  const [agencies, setAgencies] = useState<Agency[] | null>(null);
  const [agency, setAgency] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void request<Agency[]>("agencies", undefined, controller.signal).then((data) => {
      setAgencies(data);
      setAgency(data.find(({ role }) => role === "owner")?.id ?? "");
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(failureText(cause)); });
    return () => controller.abort();
  }, [attempt]);

  const owned = agencies?.filter(({ role }) => role === "owner") ?? [];
  const selected = owned.find(({ id }) => id === agency);

  return <section className="agency-members" aria-labelledby="members-title">
    <header className="workspace-page-heading members-heading">
      <div><h1 id="members-title">Agency members</h1><p>Manage who can work on invoices for your agency.</p></div>
      {owned.length > 1 && <label className="members-agency">Agency
        <select value={agency} onChange={(event) => setAgency(event.target.value)}>
          {owned.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
    </header>
    {error ? <div className="members-feedback">
      <Callout.Root color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>
      <Button type="button" variant="outline" onClick={() => { setError(""); setAttempt((count) => count + 1); }}>Retry</Button>
    </div> : !agencies ? <div className="skeleton skeleton-queue" role="status" aria-label="Loading agencies" /> : selected ?
      <MemberRoster key={selected.id} agency={selected} /> : <div className="members-empty">
        <h2>{agencies.length ? "Owner access required" : "Set up an agency first"}</h2>
        <p>{agencies.length ? "Contact your agency owner to manage billing access." : "Create an agency in Invoice designer to grant billing access."}</p>
        <Link className="button-secondary" href="/workspace/invoice-designer">Open Invoice designer</Link>
      </div>}
  </section>;
}

function MemberRoster({ agency }: { agency: Agency }) {
  const [members, setMembers] = useState<AgencyMember[] | null>(null);
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState("");
  const [target, setTarget] = useState<AgencyMember | null>(null);
  const [attempt, setAttempt] = useState(0);
  const emailField = useRef<HTMLInputElement>(null);
  const operation = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const endpoint = `memberships?agency=${agency.id}`;

  useEffect(() => {
    const controller = new AbortController();
    void request<AgencyMember[]>(endpoint, undefined, controller.signal).then(setMembers)
      .catch((cause: unknown) => { if (!controller.signal.aborted) setLoadError(failureText(cause)); });
    return () => controller.abort();
  }, [endpoint, attempt]);

  async function change(action: MembershipChange) {
    if (operation.current || !members) return;
    operation.current = true;
    setPending(true);
    setActionError("");
    setSuccess("");
    try {
      const { changed } = await request<{ changed: boolean }>(endpoint, action);
      if (action.action === "grant") {
        setEmail("");
        setSuccess(changed ? "Billing access granted." : "This account already has billing access.");
        emailField.current?.focus();
      } else {
        setSuccess(action.active ? "Billing access restored." : "Billing access revoked.");
      }
      setLoadError("");
      try { setMembers(await request<AgencyMember[]>(endpoint)); }
      catch (cause) { setLoadError(failureText(cause)); }
    } catch (cause) {
      setActionError(failureText(cause));
      if (action.action === "grant") {
        setInvalid(cause instanceof Error && cause.message === errors.ACCOUNT_NOT_FOUND);
        emailField.current?.focus();
      }
    } finally {
      operation.current = false;
      setPending(false);
    }
  }

  function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current) return;
    const address = parseEmail(email);
    if (!address) {
      setInvalid(true);
      setSuccess("");
      setActionError("Enter a valid email address.");
      emailField.current?.focus();
      return;
    }
    setInvalid(false);
    void change({ action: "grant", email: address });
  }

  function revoke() {
    if (!target) return;
    dialog.current?.close();
    void change({ action: "set_access", memberId: target.id, active: false });
  }

  return <>
    <form className="member-grant" onSubmit={grant} noValidate aria-labelledby="grant-title" aria-busy={pending}>
      <div><h2 id="grant-title">Add a billing member</h2><p id="member-email-help">Enter an existing verified account’s email. Billing members can prepare and review invoices.</p></div>
      <div className="member-form-row">
        <div className="member-email-field">
          <label htmlFor="member-email">Account email</label>
          <TextField.Root id="member-email" ref={emailField} type="email" size="3" autoComplete="off" required
            value={email} maxLength={emailMaxLength} readOnly={pending} aria-invalid={invalid}
            aria-describedby={invalid ? "member-email-help membership-action-error" : "member-email-help"}
            onChange={(event) => { setEmail(event.target.value); setInvalid(false); setActionError(""); }} />
        </div>
        <Button className="workspace-primary" size="3" type="submit" disabled={pending || !members}>{pending ? "Updating access…" : "Grant billing access"}</Button>
      </div>
    </form>
    {actionError && <Callout.Root id="membership-action-error" color="red" role="alert"><Callout.Text>{actionError}</Callout.Text></Callout.Root>}
    {success && <Callout.Root color="teal" role="status"><Callout.Text>{success}</Callout.Text></Callout.Root>}
    <section className="member-roster" aria-labelledby="roster-title">
      <header><h2 id="roster-title">{agency.name}</h2><p>Access roster</p></header>
      {loadError && <div className="members-feedback member-load-error">
        <Callout.Root color="red" role="alert"><Callout.Text>{loadError}</Callout.Text></Callout.Root>
        <Button type="button" variant="outline" onClick={() => { setLoadError(""); setAttempt((count) => count + 1); }}>Reload roster</Button>
      </div>}
      {!members && !loadError && <div className="skeleton skeleton-queue" role="status" aria-label="Loading roster" />}
      {members?.length === 0 && <p className="member-load-error">No members to display.</p>}
      {!!members?.length && <ul role="list" aria-label="Agency access roster">
        {members.map((member) => <li key={member.id} className="member-row">
          <div className="member-identity"><strong>{member.email ?? "Account email unavailable"}</strong>
            <span>{member.role === "owner" ? "Owner" : "Billing member"}</span></div>
          <span><Badge variant="soft" color={member.active ? "teal" : "gray"}>{member.active ? "Active" : "Revoked"}</Badge></span>
          <div className="member-action">{member.role === "owner" ? <span>Owner access</span> :
            <Button type="button" color="gray" variant="outline" disabled={pending} onClick={() => {
              if (member.active) { setTarget(member); dialog.current?.showModal(); }
              else void change({ action: "set_access", memberId: member.id, active: true });
            }}>{member.active ? "Revoke access" : "Restore access"}</Button>}
          </div>
        </li>)}
      </ul>}
    </section>
    <dialog ref={dialog} className="workspace-dialog membership-dialog" aria-labelledby="revoke-title" aria-describedby="revoke-detail" onClose={() => setTarget(null)}>
      <h2 id="revoke-title">Revoke billing access?</h2>
      <p id="revoke-detail"><strong>{target?.email ?? "This member"}</strong> will lose access to {agency.name}. You can restore access later.</p>
      <div className="member-dialog-actions">
        <Button type="button" variant="outline" color="gray" autoFocus onClick={() => dialog.current?.close()}>Cancel</Button>
        <Button type="button" color="red" onClick={revoke}>Revoke access</Button>
      </div>
    </dialog>
  </>;
}
