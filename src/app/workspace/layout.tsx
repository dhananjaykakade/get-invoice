import type { ReactNode } from "react";
import { Brand } from "../../modules/auth/brand";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="workspace">
      <header className="workspace-header"><Brand /></header>
      <main className="workspace-main">{children}</main>
    </div>
  );
}
