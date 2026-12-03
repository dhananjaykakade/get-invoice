import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFreelancerAuthConfig, getFreelancerUserId } from "../../../../modules/freelancer/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function FreelancerSignIn() {
  const config = getFreelancerAuthConfig();
  if (config && await getFreelancerUserId()) redirect("/freelancer/create");

  return <main className="freelancer-entry">
    <h1>Create your first invoice</h1>
    <p className="form-intro">Continue with Google to open the invoice editor.</p>
    <div className="freelancer-sign-in">
      {config ? <SignIn
        routing="path"
        path="/freelancer/sign-in"
        withSignUp
        oauthFlow="redirect"
        forceRedirectUrl="/freelancer/create"
        signUpForceRedirectUrl="/freelancer/create"
        fallback={<p className="freelancer-auth-loading" role="status">Loading Google sign-in <span className="skeleton" /></p>}
        appearance={{
          options: { socialButtonsPlacement: "top", socialButtonsVariant: "blockButton" },
          variables: { colorPrimary: "#155448", colorForeground: "#202a25", colorBackground: "#fdfdfa", borderRadius: "6px", fontFamily: "inherit" },
          elements: {
            rootBox: { width: "100%" },
            cardBox: { width: "100%", boxShadow: "none" },
            card: "freelancer-clerk-card",
            header: "freelancer-clerk-header",
            socialButtons: "freelancer-social-options",
            socialButtonsBlockButton: "freelancer-social-button",
            form: "freelancer-clerk-form",
            dividerRow: "freelancer-clerk-divider",
          },
        }}
      /> : <p className="notice notice-error" role="alert">Google sign-in is unavailable. If you run this app, configure its Clerk development keys and restart it.</p>}
    </div>
    <Link className="freelancer-secondary" href="/sign-in">Sign in to an agency workspace</Link>
  </main>;
}
