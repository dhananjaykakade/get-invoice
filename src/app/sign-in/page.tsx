import type { Metadata } from "next";
import Link from "next/link";
import { FileTextIcon } from "@radix-ui/react-icons";
import { Badge, Button } from "@radix-ui/themes";
import { isAgencySignInEnabled } from "../../modules/auth/agency-access";
import { Brand } from "../../modules/auth/brand";
import { SignInForm } from "../../modules/auth/sign-in-form";
import { getAuthConfig } from "../../modules/auth/supabase";
import "./sign-in.css";

export const metadata: Metadata = { title: { absolute: "Agency workspace | Get Invoice" } };
export const dynamic = "force-dynamic";

export default function SignIn() {
  if (!isAgencySignInEnabled()) {
    return (
      <div className="sign-in-shell">
        <header className="sign-in-header">
          <Link href="/" className="brand"><FileTextIcon className="brand-mark" aria-hidden="true" /> Get Invoice</Link>
        </header>
        <main className="sign-in-layout agency-coming-soon">
          <section className="sign-in-content">
            <h1>Agency workspace is coming soon</h1>
            <p className="form-intro">Freelancers can sign in now to create and download invoices.</p>
            <Button asChild size="3" className="agency-continue">
              <Link href="/freelancer/sign-in">Continue to freelancer sign-in</Link>
            </Button>
          </section>
        </main>
      </div>
    );
  }

  const config = getAuthConfig();
  return (
    <div className="sign-in-shell">
      <header className="sign-in-header"><Brand /></header>
      <main className="sign-in-layout">
        <SignInForm localInbox={config?.localInbox ?? null} showSetupHelp={!config && process.env.NODE_ENV === "development"} />
        <figure className="review-example">
          <figcaption>Example invoice check</figcaption>
          <div className="example-document">
            <header>
              <span className="example-reference">INV-1048</span>
              <Badge color="red" variant="soft" size="2">Blocker</Badge>
            </header>
            <h2>Hours reconciliation</h2>
            <dl className="review-values">
              <div><dt>Approved timesheet</dt><dd>152.00 h</dd></div>
              <div><dt>Billed on invoice</dt><dd>160.00 h</dd></div>
              <div><dt>Difference</dt><dd>+8.00 h</dd></div>
            </dl>
            <p>Review the extra 8 hours before sending this invoice.</p>
          </div>
        </figure>
      </main>
    </div>
  );
}
