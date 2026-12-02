import type { ReactNode } from "react";
import { WorkspaceNavigation } from "../../modules/workspace/navigation";
import "../../modules/workspace/workspace.css";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="workspace">
      <a className="workspace-skip" href="#workspace-main">Skip to main content</a>
      <WorkspaceNavigation />
      <main className="workspace-main" id="workspace-main" tabIndex={-1}>{children}</main>
    </div>
  );
}
