"use client";

import { Button } from "@radix-ui/themes";
import { useId, useState, type KeyboardEvent } from "react";
import { invoiceTaxLabels, percent, type Invoice } from "../invoices/domain";
import { taxCountries, taxReference } from "./tax-references";

type TaxLabel = NonNullable<Invoice["taxLabel"]>;

export function TaxCalculator({ country, setCountry, apply }: { country: string; setCountry: (value: string) => void; apply: (label: TaxLabel, rate: string) => void }) {
  const [label, setLabel] = useState<TaxLabel>("Tax");
  const [rate, setRate] = useState("");
  const [feedback, setFeedback] = useState("");
  const [invalid, setInvalid] = useState(false);
  const feedbackId = useId();
  const reference = taxReference(country);

  function selectCountry(value: string) {
    const next = taxReference(value);
    setCountry(value);
    setLabel(next.label);
    setRate(next.rate ?? "");
    setFeedback("");
    setInvalid(false);
  }

  function applyRate() {
    const checked = percent.safeParse(rate.trim());
    setInvalid(!checked.success);
    if (!checked.success) {
      setFeedback("Enter a rate from 0 to 100 with up to two decimal places.");
      return;
    }
    apply(label, checked.data);
    setFeedback(`Applied ${checked.data}% to all current line items. Each rate is still editable.`);
  }

  function applyWithEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      applyRate();
    }
  }

  return <details className="freelancer-tax">
    <summary>Calculate GST, VAT or sales tax</summary>
    <div className="designer-fields">
      <p className="designer-muted">Select the country where tax applies to see reference rates in each line’s tax menu. Use the controls below to apply one rate to all lines.</p>
      {country === "IN" && <p className="designer-muted">Choose IGST for an interstate supply or the applicable central and state or union territory split for an intrastate supply.</p>}
      <div className="designer-pair">
        <label className="designer-field">Tax country
          <select value={country} onChange={(event) => selectCountry(event.target.value)}>
            <option value="">Enter a rate manually</option>
            {taxCountries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="designer-field">Tax label
          <select value={label} onChange={(event) => { setLabel(event.target.value as TaxLabel); setFeedback(""); }}>
            {invoiceTaxLabels.map((tax) => <option key={tax}>{tax}</option>)}
          </select>
        </label>
        <label className="designer-field">Rate (%)
          <input value={rate} inputMode="decimal" placeholder="e.g. 10" aria-invalid={invalid} aria-describedby={invalid ? feedbackId : undefined}
            onChange={(event) => { setRate(event.target.value); setFeedback(""); setInvalid(false); }} onKeyDown={applyWithEnter} />
        </label>
        <div className="designer-field freelancer-tax-action"><Button type="button" variant="outline" onClick={applyRate}>Apply to current lines</Button></div>
      </div>
      {reference.source && <p className="designer-muted">
        {reference.rate ? `Standard reference rate: ${reference.rate}%. ` : "Rates depend on the sale or region. "}
        <a href={reference.source} target="_blank" rel="noreferrer">Official tax guidance</a>
      </p>}
      {feedback && <p id={feedbackId} className="designer-muted" role={invalid ? "alert" : "status"}>{feedback}</p>}
    </div>
  </details>;
}
