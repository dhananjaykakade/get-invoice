"use client";

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="workspace-content" aria-labelledby="workspace-error">
      <h1 id="workspace-error">Workspace unavailable</h1>
      <p className="form-intro" role="alert">We couldn’t verify your access. Try again in a moment.</p>
      <button className="button-primary workspace-action" type="button" onClick={reset}>Try again</button>
    </section>
  );
}
