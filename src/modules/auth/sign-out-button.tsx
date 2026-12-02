"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Spinner } from "@radix-ui/themes";
import { sendAuthRequest } from "./browser";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inProgress = useRef(false);

  async function signOut() {
    if (inProgress.current) return;
    inProgress.current = true;
    setError("");
    setPending(true);
    const failure = await sendAuthRequest("sign-out", {}, "We couldn’t sign you out. Please try again.");
    if (!failure) {
      router.replace("/sign-in");
      router.refresh();
      return;
    }
    inProgress.current = false;
    setPending(false);
    setError(failure.message);
  }

  return (
    <div className="workspace-controls">
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <Button size="3" className="workspace-primary workspace-action" type="button" disabled={pending} onClick={() => void signOut()}>
        {pending && <Spinner aria-hidden="true" />}
        {pending ? "Signing out…" : "Sign out"}
      </Button>
    </div>
  );
}
