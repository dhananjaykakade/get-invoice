"use client";

import { Button } from "@radix-ui/themes";

export default function FreelancerError({ reset }: { reset: () => void }) {
  return <main className="freelancer-entry">
    <h1>Could not check your sign-in</h1>
    <p className="form-intro" role="alert">Try again to open the invoice editor.</p>
    <Button className="freelancer-retry" type="button" onClick={reset}>Try again</Button>
  </main>;
}
