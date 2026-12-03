import { ClerkProvider } from "@clerk/nextjs";
import { FileTextIcon } from "@radix-ui/react-icons";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getFreelancerAuthConfig } from "../../modules/freelancer/auth";
import "../../modules/invoices/editor.css";
import "../../modules/freelancer/freelancer.css";

export const metadata: Metadata = {
  title: { default: "Get Invoice", template: "%s | Get Invoice" },
  description: "Create an invoice and preview it in a professional layout.",
};

export const dynamic = "force-dynamic";

export default function FreelancerLayout({ children }: { children: ReactNode }) {
  const config = getFreelancerAuthConfig();
  const content = <div className="freelancer-shell">
    <header className="freelancer-masthead">
      <Link className="brand" href="/freelancer/create">
        <FileTextIcon className="brand-mark" aria-hidden="true" /> Get Invoice
      </Link>
    </header>
    {children}
  </div>;

  if (!config) return content;
  return <ClerkProvider
    publishableKey={config.publishableKey}
    signInUrl="/freelancer/sign-in"
    signInForceRedirectUrl="/freelancer/create"
    signUpForceRedirectUrl="/freelancer/create"
    afterSignOutUrl="/freelancer/sign-in"
    allowedRedirectOrigins={[config.origin]}
    telemetry={false}
  >{content}</ClerkProvider>;
}
