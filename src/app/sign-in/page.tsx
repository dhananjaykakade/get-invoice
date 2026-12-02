import type { Metadata } from "next";
import { Brand } from "../../modules/auth/brand";
import { SignInForm } from "../../modules/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignIn() {
  return (
    <div className="sign-in-layout">
      <main className="sign-in-main">
        <SignInForm />
      </main>
      <aside className="product-panel" aria-label="About Invoice Compliance">
        <Brand />
        <div className="product-details">
          <h2>Catch invoice issues before you send.</h2>
          <p>Check billed hours against approved timesheets and confirm that each client’s required documents are included.</p>
          <figure className="review-example">
            <figcaption>Example invoice check</figcaption>
            <div className="review-heading">
              <strong>Billed hours exceed approved time</strong>
              <span className="review-blocker"><span aria-hidden="true">!</span> Blocker</span>
            </div>
            <dl className="review-values">
              <div><dt>Expected · Approved</dt><dd>152.00 <span>h</span></dd></div>
              <div><dt>Actual · Billed</dt><dd>160.00 <span>h</span></dd></div>
              <div><dt>Difference</dt><dd>+8.00 <span>h</span></dd></div>
            </dl>
          </figure>
        </div>
      </aside>
    </div>
  );
}
