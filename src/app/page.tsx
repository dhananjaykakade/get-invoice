import { CodeIcon, FileTextIcon, LayoutIcon } from "@radix-ui/react-icons";
import { Button } from "@radix-ui/themes";
import type { Metadata } from "next";
import Link from "next/link";
import { InvoiceExample } from "../modules/landing/invoice-example";
import { InvoiceMotion } from "../modules/landing/invoice-motion";
import "../modules/landing/landing.css";
import "../modules/landing/invoice-motion.css";

export const metadata: Metadata = {
  title: { absolute: "Get Invoice | Invoice editor for freelancers" },
  description: "Build a professional invoice, see exact totals and preview the finished layout with Get Invoice.",
};

export default function Home() {
  return <div className="landing">
    <a className="landing-skip" href="#main-content">Skip to content</a>
    <header className="landing-header">
      <div className="landing-container landing-header-inner">
        <Link href="/" className="brand"><FileTextIcon className="brand-mark" aria-hidden="true" /> Get Invoice</Link>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#how-it-works" className="landing-nav-how">How it works</a>
          <Link href="/sign-in">Agency workspace</Link>
        </nav>
      </div>
    </header>

    <main id="main-content">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-container landing-intro">
          <p className="landing-eyebrow">Invoicing for freelancers</p>
          <h1 id="landing-title">Turn your work into <em>an invoice.</em></h1>
          <p className="landing-lead">Add your client and line items, choose a layout, and see the finished invoice with every total calculated for you.</p>
          <div className="landing-actions">
            <Button asChild size="3" className="landing-primary"><Link href="/freelancer/create">Create an invoice</Link></Button>
            <a className="landing-text-action" href="#invoice-example">See an example</a>
          </div>
          <p className="landing-auth-note">Sign in with Google to open the free editor.</p>
        </div>
        <InvoiceMotion />
      </section>

      <section id="how-it-works" className="landing-workflow" aria-labelledby="workflow-title">
        <div className="landing-container landing-workflow-inner">
          <div>
            <h2 id="workflow-title">From line items to a finished preview.</h2>
          </div>
          <ol className="landing-workflow-steps">
            <li><FileTextIcon aria-hidden="true" /><div><h3>Enter the billing details</h3><p>Add your client, due date and line items. Get Invoice calculates discounts, taxes and the balance.</p></div></li>
            <li><LayoutIcon aria-hidden="true" /><div><h3>Choose a layout</h3><p>Pick a template and add your own logo or colors when you need them.</p></div></li>
            <li><CodeIcon aria-hidden="true" /><div><h3>Preview the finished invoice</h3><p>Review the rendered document with the same layout and totals used by the LaTeX engine.</p></div></li>
          </ol>
        </div>
      </section>
      <div className="landing-container landing-example-wrap"><InvoiceExample /></div>
    </main>

    <footer className="landing-container landing-footer">
      <Link href="/" className="brand"><FileTextIcon className="brand-mark" aria-hidden="true" /> Get Invoice</Link>
      <Link href="/sign-in">Agency workspace</Link>
    </footer>
  </div>;
}
