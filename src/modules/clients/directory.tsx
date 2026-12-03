"use client";

import Link from "next/link";
import { Badge, Button, Callout, Table, TextArea, TextField } from "@radix-ui/themes";
import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { clientSchema } from "../invoices/domain";
import type { Agency } from "../invoices/repository";
import type { ClientChange, ClientDetails, ClientRecord } from "./contracts";

const messages: Record<string, string> = {
  NAME_OR_VERSION_EXISTS: "A client with this name already exists. Check the archived clients too.",
  CLIENT_CHANGED: "Someone changed this client. Close the dialog and reload the directory before saving again.",
  CLIENT_ARCHIVED: "Restore this client before editing it.",
  CLIENT_NOT_FOUND: "This client is no longer available.",
  OWNER_REQUIRED: "Only an agency owner can change client records.",
  AGENCY_NOT_FOUND: "You no longer have access to this agency.",
  AUTH_REQUIRED: "Sign in again to view clients.",
  RATE_LIMITED: "Too many changes. Try again in a minute.",
};

async function request<T>(path: string, signal?: AbortSignal, change?: ClientChange): Promise<T> {
  const response = await fetch(`/api/invoices/${path}`, { signal, ...(change && {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change),
  }) });
  if (!response.ok) {
    const code = (await response.json().catch(() => null))?.error?.code;
    throw new Error(messages[code] ?? "The client directory request failed. Try again.");
  }
  return response.json();
}

function message(error: unknown) { return error instanceof Error ? error.message : "The client directory request failed."; }

export function ClientDirectory() {
  const [agencies, setAgencies] = useState<Agency[] | null>(null);
  const [agencyId, setAgencyId] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    void request<Agency[]>("agencies", abort.signal).then((data) => {
      if (abort.signal.aborted) return;
      setAgencies(data);
      setAgencyId(data[0]?.id ?? "");
    }).catch((cause) => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, [retry]);

  const agency = agencies?.find(({ id }) => id === agencyId);
  return <section className="client-directory" aria-labelledby="clients-title">
    <header className="workspace-page-heading client-heading">
      <div><h1 id="clients-title">Clients</h1><p>Find and reuse billing details for your agency’s invoices.</p></div>
      {agencies && agencies.length > 1 && <label className="client-agency">Agency
        <select value={agencyId} onChange={(event) => setAgencyId(event.target.value)}>
          {agencies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
    </header>
    {error ? <div className="client-feedback"><Callout.Root color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>
      <Button variant="outline" onClick={() => { setError(""); setRetry(retry + 1); }}>Retry</Button></div> :
      !agencies ? <div className="skeleton skeleton-queue" role="status" aria-label="Loading agencies" /> :
        agency ? <AgencyClients key={agency.id} agency={agency} /> : <div className="client-no-agency">
          <h2>Set up an agency first</h2><p>Create an agency in Invoice designer to build your client directory.</p>
          <Link className="button-secondary" href="/workspace/invoice-designer">Open Invoice designer</Link>
        </div>}
  </section>;
}

type ClientDialog = { mode: "create" } | { mode: "record"; record: ClientRecord };
const blank: ClientDetails = { name: "", address: "", email: "", taxId: "" };
const fieldNames = { name: "Client name", address: "Billing address", email: "Billing email", taxId: "Tax registration number" } as const;

function AgencyClients({ agency }: { agency: Agency }) {
  const endpoint = `clients?agency=${agency.id}`;
  const [clients, setClients] = useState<ClientRecord[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("active");
  const [dialogState, setDialogState] = useState<ClientDialog | null>(null);
  const [details, setDetails] = useState<ClientDetails>(blank);
  const [dialogError, setDialogError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof ClientDetails, string>>>({});
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const operation = useRef(false);
  const trigger = useRef<HTMLElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const dialogCancel = useRef<HTMLButtonElement>(null);
  const owner = agency.role === "owner";

  useEffect(() => {
    const abort = new AbortController();
    void request<ClientRecord[]>(endpoint, abort.signal).then((data) => {
      if (!abort.signal.aborted) setClients(data);
    }).catch((cause) => { if (!abort.signal.aborted) { setClients(null); setLoadError(message(cause)); } });
    return () => abort.abort();
  }, [endpoint, reload]);

  useEffect(() => {
    if (dialogState && !dialog.current?.open) dialog.current?.showModal();
  }, [dialogState]);

  useEffect(() => { if (confirmArchive) dialogCancel.current?.focus(); }, [confirmArchive]);

  function open(target: HTMLElement, record?: ClientRecord) {
    trigger.current = target;
    setDetails(record ? { name: record.name, address: record.address, email: record.email, taxId: record.taxId } : blank);
    setDialogError(""); setFieldErrors({}); setConfirmArchive(false);
    setDialogState(record ? { mode: "record", record } : { mode: "create" });
  }

  function restoreFocus() {
    setDialogState(null);
    setConfirmArchive(false);
    requestAnimationFrame(() => (trigger.current?.isConnected ? trigger.current : addButton.current)?.focus());
  }

  async function save(change: ClientChange) {
    if (operation.current) return;
    operation.current = true;
    setPending(true); setDialogError("");
    try {
      const result = await request<ClientRecord>(endpoint, undefined, change);
      setClients((current) => [...(current ?? []).filter(({ id }) => id !== result.id), result]);
      setNotice(change.action === "create" ? "Client added." : change.action === "update" ? "Client details saved." : result.archived ? "Client archived." : "Client restored.");
      if (change.action === "create") { setQuery(""); setFilter("active"); }
      dialog.current?.close();
    } catch (cause) {
      setDialogError(message(cause));
    } finally { operation.current = false; setPending(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialogState || !owner || (dialogState.mode === "record" && dialogState.record.archived)) return;
    const parsed = clientSchema.safeParse(details);
    if (!parsed.success) {
      const issues: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) issues[issue.path[0] as keyof ClientDetails] ??= issue.message;
      setFieldErrors(issues);
      const first = parsed.error.issues[0]?.path[0];
      if (first) document.getElementById(`client-${String(first)}`)?.focus();
      return;
    }
    setFieldErrors({});
    if (dialogState.mode === "create") void save({ action: "create", details: parsed.data });
    else void save({ action: "update", id: dialogState.record.id, revision: dialogState.record.revision, details: parsed.data });
  }

  const needle = query.trim().toLowerCase();
  const visible = clients?.filter((client) => (filter === "all" || client.archived === (filter === "archived")) &&
    [client.name, client.email, client.taxId].some((value) => value.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const record = dialogState?.mode === "record" ? dialogState.record : null;
  const editable = owner && !record?.archived;

  return <>
    <div className="client-context"><div><h2>{agency.name}</h2>{!owner && <p>Agency owners manage client records.</p>}</div>
      {owner && <Button ref={addButton} type="button" className="workspace-primary" size="3" disabled={!clients} onClick={(event) => open(event.currentTarget)}>Add client</Button>}
    </div>
    {notice && <Callout.Root color="teal" role="status"><Callout.Text>{notice}</Callout.Text></Callout.Root>}
    {loadError ? <div className="client-feedback"><Callout.Root color="red" role="alert"><Callout.Text>{loadError}</Callout.Text></Callout.Root>
      <Button variant="outline" onClick={() => { setLoadError(""); setReload(reload + 1); }}>Retry directory</Button></div> :
      !clients ? <div className="skeleton skeleton-queue" role="status" aria-label="Loading client directory" /> : <section className="client-list" aria-label="Client directory">
        <div className="client-toolbar">
          <TextField.Root aria-label="Search clients" size="3" placeholder="Search clients" value={query} onChange={(event) => setQuery(event.target.value)}>
            <TextField.Slot><MagnifyingGlassIcon aria-hidden="true" /></TextField.Slot>
          </TextField.Root>
          <div className="client-filter"><label htmlFor="client-status-filter">Status</label><select id="client-status-filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option>
          </select></div>
          <p className="client-count" role="status">{visible?.length ?? 0} {(visible?.length === 1) ? "client" : "clients"}</p>
        </div>
        {!visible?.length ? <p className="client-empty">{clients.length ? "No clients match your search or status filter." : "No client records yet."}</p> :
          <Table.Root variant="ghost" aria-label="Clients">
            <Table.Header><Table.Row><Table.ColumnHeaderCell scope="col">Client</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell scope="col" className="client-contact">Billing email</Table.ColumnHeaderCell>
              <Table.ColumnHeaderCell scope="col">Status</Table.ColumnHeaderCell><Table.ColumnHeaderCell scope="col">Actions</Table.ColumnHeaderCell>
            </Table.Row></Table.Header>
            <Table.Body>{visible.map((client) => <Table.Row key={client.id}>
              <Table.RowHeaderCell scope="row">{client.name}</Table.RowHeaderCell>
              <Table.Cell className="client-contact">{client.email || "—"}</Table.Cell>
              <Table.Cell><Badge color={client.archived ? "gray" : "teal"} variant="soft">{client.archived ? "Archived" : "Active"}</Badge></Table.Cell>
              <Table.Cell><Button type="button" variant="outline" color="gray" aria-label={`${owner && !client.archived ? "Edit" : "View"} ${client.name}`} onClick={(event) => open(event.currentTarget, client)}>
                {owner && !client.archived ? "Edit" : "View"}
              </Button></Table.Cell>
            </Table.Row>)}</Table.Body>
          </Table.Root>}
      </section>}
    <dialog ref={dialog} className="workspace-dialog client-dialog" aria-labelledby="client-dialog-title" onClose={restoreFocus}
      onCancel={(event) => { if (operation.current) event.preventDefault(); }}>
      {dialogState && <form onSubmit={submit} noValidate aria-busy={pending}>
        <h2 id="client-dialog-title">{confirmArchive ? "Archive this client?" : record ? (editable ? "Edit client" : "Client details") : "Add client"}</h2>
        {confirmArchive ? <p><strong>{record?.name}</strong> will be removed from the active directory. You can restore it later.</p> :
          <div className="client-fields">
            {(Object.keys(fieldNames) as (keyof ClientDetails)[]).map((key) => {
              const id = `client-${key}`;
              const props = { id, value: details[key], readOnly: !editable || pending, "aria-invalid": !!fieldErrors[key],
                "aria-describedby": fieldErrors[key] ? `${id}-error` : undefined,
                onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  setDetails((current) => ({ ...current, [key]: event.target.value }));
                  setFieldErrors((current) => ({ ...current, [key]: undefined }));
                },
              };
              return <div key={key}><label htmlFor={id}>{fieldNames[key]}</label>
                {key === "address" ? <TextArea {...props} rows={3} /> : <TextField.Root {...props} type={key === "email" ? "email" : "text"} required={key === "name"} autoFocus={key === "name" && editable} />}
                {fieldErrors[key] && <p className="client-field-error" id={`${id}-error`}>{fieldErrors[key]}</p>}
              </div>;
            })}
          </div>}
        {dialogError && <Callout.Root color="red" role="alert"><Callout.Text>{dialogError}</Callout.Text></Callout.Root>}
        <div className="client-dialog-actions">
          {owner && record && !record.archived && !confirmArchive && <Button type="button" variant="ghost" color="red" disabled={pending} onClick={() => { setDialogError(""); setConfirmArchive(true); }}>Archive client</Button>}
          <Button ref={dialogCancel} type="button" variant="outline" color="gray" disabled={pending} onClick={() => {
            if (confirmArchive) { setConfirmArchive(false); setDialogError(""); } else dialog.current?.close();
          }}>{owner && (!record?.archived || confirmArchive) ? "Cancel" : "Close"}</Button>
          {owner && record && (confirmArchive || record.archived) ? <Button type="button" color={confirmArchive ? "red" : "teal"} disabled={pending}
            onClick={() => void save({ action: "set_archived", id: record.id, revision: record.revision, archived: confirmArchive })}>
            {pending ? "Saving…" : confirmArchive ? "Confirm archive" : "Restore client"}
          </Button> : editable && <Button type="submit" className="workspace-primary" disabled={pending}>{pending ? "Saving…" : "Save client"}</Button>}
        </div>
      </form>}
    </dialog>
  </>;
}
