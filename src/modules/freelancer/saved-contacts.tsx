"use client";

import { Button, Callout } from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import type { Invoice } from "../invoices/domain";
import { companyContactId, contactSchema, type SavedContact } from "./contact-schema";

const contactsUrl = "/api/freelancer/contacts";
const blankClient = { name: "", email: "", address: "", taxId: "" };

export function SavedContacts({ invoice, update }: { invoice: Invoice; update: (patch: Partial<Invoice>) => void }) {
  const [contacts, setContacts] = useState<SavedContact[] | null>(null);
  const [reload, setReload] = useState(0);
  const [clientId, setClientId] = useState("");
  const [saving, setSaving] = useState<SavedContact["kind"] | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const newClientId = useRef<string | null>(null);
  const savePending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(contactsUrl, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const result: { contacts: SavedContact[] } = await response.json();
        if (!controller.signal.aborted) setContacts(result.contacts);
      } catch {
        if (!controller.signal.aborted) setError("Saved contacts could not load.");
      }
    }
    void load();
    return () => controller.abort();
  }, [reload]);

  const company = contacts?.find((contact) => contact.kind === "company");
  const clients = contacts?.filter((contact) => contact.kind === "client") ?? [];

  function useClient(id: string) {
    const client = clients.find((contact) => contact.id === id);
    setClientId(id);
    setStatus(client ? "Client details copied to this invoice." : "");
    setError("");
    newClientId.current = null;
    update({ client: client?.details ?? blankClient });
  }

  async function save(kind: SavedContact["kind"]) {
    if (savePending.current) return;
    const id = kind === "company" ? companyContactId : clientId || (newClientId.current ??= crypto.randomUUID());
    const contact = contactSchema.safeParse({ id, kind, details: invoice[kind] });
    setStatus("");
    setError("");
    if (!contact.success) {
      setError(`Check the ${kind} details. ${contact.error.issues[0].message}`);
      return;
    }
    savePending.current = true;
    setSaving(kind);
    try {
      const response = await fetch(contactsUrl, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(contact.data) });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.code === "CONTACT_LIMIT" ? "You have reached the saved client limit." : "The contact could not be saved. Try again.");
        return;
      }
      const saved: SavedContact = result.contact;
      setContacts((current) => [...(current ?? []).filter((item) => item.id !== saved.id), saved]
        .sort((a, b) => a.details.name.localeCompare(b.details.name)));
      if (kind === "client") setClientId(saved.id);
      setStatus(kind === "company" ? "Company details saved." : "Client details saved.");
    } catch {
      setError("The contact could not be saved. Try again.");
    } finally {
      savePending.current = false;
      setSaving(null);
    }
  }

  return <div className="freelancer-contacts" aria-busy={saving !== null || (contacts === null && !error)}>
    {error && <Callout.Root color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>}
    {contacts === null ? error ? <Button type="button" variant="outline" onClick={() => { setError(""); setReload((count) => count + 1); }}>Retry saved contacts</Button> :
      <div className="skeleton freelancer-contacts-skeleton" role="status" aria-label="Loading saved contacts" /> : <>
      <div className="freelancer-contact-actions">
        {company && <Button type="button" variant="outline" disabled={saving !== null} onClick={() => {
          update({ company: company.details });
          setStatus("Company details copied to this invoice.");
          setError("");
        }}>Use saved company</Button>}
        <Button type="button" variant="outline" disabled={saving !== null} onClick={() => void save("company")}>
          {saving === "company" ? "Saving company…" : company ? "Update saved company" : "Save company"}
        </Button>
      </div>
      <div className="freelancer-contact-actions">
        <label className="designer-field">Saved client
          <select value={clientId} disabled={saving !== null} onChange={(event) => useClient(event.target.value)}>
            <option value="">New client</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.details.name}{client.details.email ? ` (${client.details.email})` : ""}</option>)}
          </select>
        </label>
        <Button type="button" variant="outline" disabled={saving !== null} onClick={() => void save("client")}>
          {saving === "client" ? "Saving client…" : clientId ? "Update saved client" : "Save client"}
        </Button>
      </div>
      {status && <p className="designer-muted" role="status">{status}</p>}
    </>}
  </div>;
}
