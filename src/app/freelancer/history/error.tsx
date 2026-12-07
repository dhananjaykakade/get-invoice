"use client";

import { Button, Callout } from "@radix-ui/themes";
import { useTransition } from "react";
import { FreelancerNavigation } from "../../../modules/freelancer/navigation";

export default function InvoiceHistoryError({ retry }: { retry: () => void }) {
  const [pending, startTransition] = useTransition();

  return <main className="freelancer-editor freelancer-history">
    <FreelancerNavigation current="history" />
    <h1>Invoice history</h1>
    <Callout.Root className="freelancer-history-error" color="red" role="alert">
      <Callout.Text>Invoice history could not load. Try again in a moment.</Callout.Text>
    </Callout.Root>
    <Button className="freelancer-retry" type="button" disabled={pending} onClick={() => startTransition(retry)}>
      {pending ? "Trying again…" : "Try again"}
    </Button>
  </main>;
}
