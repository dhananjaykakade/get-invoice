"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, TextField } from "@radix-ui/themes";
import { FileTextIcon, IdCardIcon, MagnifyingGlassIcon, ReaderIcon, PersonIcon, ArchiveIcon } from "@radix-ui/react-icons";
import { Brand } from "../auth/brand";
import { matchesQuery, sampleInvoices } from "./sample-invoices";

const pages = [
  { label: "Invoice reviews", href: "/workspace", Icon: ReaderIcon },
  { label: "Account", href: "/workspace/account", Icon: PersonIcon },
  { label: "Invoice designer", href: "/workspace/invoice-designer", Icon: FileTextIcon },
  { label: "Clients", href: "/workspace/clients", Icon: ArchiveIcon },
  { label: "Members", href: "/workspace/members", Icon: IdCardIcon },
] as const;

const commands = [
  ...pages.map(({ label, href }) => ({ label, href, detail: "Page" })),
  ...sampleInvoices.map(({ id, client }) => ({ label: `${id} · ${client}`, href: `/workspace?invoice=${id}`, detail: "Sample invoice" })),
];

export function WorkspaceNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const current = pages.find(({ href }) => href === pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = commands.filter(({ label, detail }) => matchesQuery(`${label} ${detail}`, query));

  function openSearch() {
    if (!dialog.current || document.querySelector("dialog[open]")) return;
    dialog.current.showModal();
    input.current?.focus();
  }

  useEffect(() => {
    function onShortcut(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      openSearch();
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (dialog.current?.open) document.getElementById(`command-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, query]);

  function go(href: string) {
    dialog.current?.close();
    const target = new URL(href, window.location.origin);
    if (target.pathname === pathname) window.history.replaceState(null, "", href);
    else router.push(href);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (!results.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[active].href);
    }
  }

  return (
    <>
      <aside className="workspace-sidebar">
        <Brand />
        <nav aria-label="Workspace">
          {pages.map(({ label, href, Icon }) => (
            <Link key={href} href={href} aria-current={current?.href === href ? "page" : undefined}>
              <Icon aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
      </aside>
      <header className="workspace-topbar">
        <nav className="workspace-crumb" aria-label="Breadcrumb">
          {current?.href === "/workspace" ? <span>Workspace</span> : <Link href="/workspace">Workspace</Link>}
          {current && <><span aria-hidden="true">/</span><span aria-current="page">{current.label}</span></>}
        </nav>
        <Button size="3" variant="outline" color="gray" type="button" className="workspace-search-trigger" aria-label="Search workspace" aria-haspopup="dialog"
          aria-keyshortcuts="Control+k Meta+k" onClick={openSearch}>
          <MagnifyingGlassIcon aria-hidden="true" /><span>Search<span className="search-long-label"> workspace</span></span><kbd aria-hidden="true">Ctrl / ⌘ K</kbd>
        </Button>
      </header>
      <dialog className="workspace-dialog command-dialog" ref={dialog} aria-labelledby="command-title"
        onClose={() => { setQuery(""); setActive(0); }} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="command-body">
          <div className="dialog-heading">
            <h2 id="command-title">Search workspace</h2>
            <button type="button" className="button-secondary" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <TextField.Root size="3" ref={input} className="command-input" role="combobox" aria-label="Search pages and sample invoices"
            aria-controls="command-results" aria-expanded={results.length > 0} aria-autocomplete="list"
            aria-activedescendant={results[active] && `command-${active}`}
            placeholder="Search pages or invoice numbers" value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={handleKey} />
          <ul id="command-results" role="listbox" aria-label="Search results" className="command-results" hidden={results.length === 0}>
            {results.map(({ label, detail, href }, index) => (
              <li key={href} id={`command-${index}`} role="option" aria-selected={index === active}
                onClick={() => go(href)}>{label}<span>{detail}</span></li>
            ))}
          </ul>
          {!results.length && <p className="command-empty" role="status">No pages or sample invoices match your search.</p>}
          <p className="command-help"><kbd>↑</kbd> <kbd>↓</kbd> to move <kbd>Enter</kbd> to open <kbd>Esc</kbd> to close</p>
        </div>
      </dialog>
    </>
  );
}
