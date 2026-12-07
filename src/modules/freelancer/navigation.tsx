import { SignOutButton } from "@clerk/nextjs";
import { Button } from "@radix-ui/themes";
import Link from "next/link";

export function FreelancerNavigation({ current }: { current: "create" | "history" }) {
  return <nav className="freelancer-workspace-nav" aria-label="Freelancer workspace">
    <Link href="/freelancer/create" prefetch={false} aria-current={current === "create" ? "page" : undefined}>Create invoice</Link>
    <Link href="/freelancer/history" prefetch={false} aria-current={current === "history" ? "page" : undefined}>Invoice history</Link>
    <SignOutButton redirectUrl="/freelancer/sign-in">
      <Button type="button" variant="outline" color="gray">Sign out</Button>
    </SignOutButton>
  </nav>;
}
