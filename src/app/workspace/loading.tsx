export default function WorkspaceLoading() {
  return (
    <div className="workspace-content" role="status" aria-busy="true">
      <span className="sr-only">Loading workspace</span>
      <div className="skeleton skeleton-title" aria-hidden="true" />
      <div className="skeleton skeleton-line" aria-hidden="true" />
      <div className="skeleton skeleton-button" aria-hidden="true" />
    </div>
  );
}
