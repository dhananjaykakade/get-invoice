"use client";

import { ChevronDownIcon } from "@radix-ui/react-icons";
import { Button, Popover, TextField } from "@radix-ui/themes";
import { useId, useState } from "react";
import { lineTaxTreatments, percent, type Invoice, type LineTaxTreatment } from "../invoices/domain";
import { taxReference } from "./tax-references";

type TaxSelection = Pick<Invoice["lines"][number], "tax" | "taxTreatment">;

export function LineTaxPicker({ country, line, value, label, change }: {
  country: string; line: number; value: TaxSelection; label?: Invoice["taxLabel"]; change: (selection: TaxSelection) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [custom, setCustom] = useState(false);
  const [rate, setRate] = useState("");
  const [treatment, setTreatment] = useState<LineTaxTreatment>("Tax");
  const [error, setError] = useState(false);
  const fieldId = useId();
  const reference = taxReference(country);
  const choices: { label: string; selection: TaxSelection }[] = [{ label: "No tax (0%)", selection: { tax: "0", taxTreatment: undefined } }];
  const treatments = country === "IN" ? (["IGST", "CGST + SGST", "CGST + UTGST"] as const) : [reference.label];
  const rates = country === "IN" ? ["5", "18", "40"] : country === "GB" ? ["0", "5", "20"] : reference.rate ? [reference.rate] : [];

  for (const taxTreatment of treatments) {
    for (const tax of rates) choices.push({ label: `${taxTreatment} (${tax}%)`, selection: { tax, taxTreatment } });
  }

  const matches = choices.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = !value.taxTreatment && Number(value.tax) === 0 ? "No tax (0%)" : `${value.taxTreatment ?? label ?? "Tax"} (${value.tax}%)`;

  function choose(selection: TaxSelection) {
    change(selection);
    setOpen(false);
  }

  function saveCustom() {
    const checked = percent.safeParse(rate.trim());
    setError(!checked.success);
    if (checked.success) choose({ tax: checked.data, taxTreatment: treatment });
  }

  return <div className="designer-field freelancer-line-tax">
    <label htmlFor={fieldId}>Tax</label>
    <Popover.Root open={open} onOpenChange={(next) => {
      setOpen(next);
      if (next) { setQuery(""); setCustom(false); setError(false); }
    }}>
      <Popover.Trigger>
        <Button id={fieldId} type="button" variant="outline" color="gray" aria-label={`Tax for line ${line}: ${selected}`}>{selected}<ChevronDownIcon /></Button>
      </Popover.Trigger>
      <Popover.Content className="freelancer-tax-popover" aria-label={`Choose tax for line ${line}`} align="start" sideOffset={6} collisionPadding={12}>
        {custom ? <>
          <label className="designer-field">Custom tax type
            <select value={treatment} onChange={(event) => setTreatment(event.target.value as LineTaxTreatment)}>
              {lineTaxTreatments.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <label className="designer-field">Custom rate (%)
            <TextField.Root value={rate} inputMode="decimal" aria-invalid={error} onChange={(event) => { setRate(event.target.value); setError(false); }}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); saveCustom(); } }} />
          </label>
          {error && <p className="designer-muted" role="alert">Enter a rate from 0 to 100 with up to two decimal places.</p>}
          <Button type="button" onClick={saveCustom}>Apply rate</Button>
        </> : <>
          <TextField.Root type="search" aria-label="Search tax rates" placeholder={country === "IN" ? "Search IGST, CGST or UTGST" : "Search tax rates"} value={query} onChange={(event) => setQuery(event.target.value)} />
          {!country && <p className="designer-muted">Choose a tax country above to see local reference rates.</p>}
          <div className="freelancer-tax-options">
            {matches.map((option) => <Button key={option.label} type="button" variant={selected === option.label ? "soft" : "ghost"}
              aria-pressed={selected === option.label} onClick={() => choose(option.selection)}>{option.label}</Button>)}
            {matches.length === 0 && <p className="designer-muted">No matching reference rates.</p>}
          </div>
          <Button type="button" variant="outline" onClick={() => {
            setTreatment(value.taxTreatment ?? reference.label);
            setRate(value.tax === "0" ? "" : value.tax);
            setCustom(true);
          }}>Custom rate</Button>
        </>}
      </Popover.Content>
    </Popover.Root>
  </div>;
}
