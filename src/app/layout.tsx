import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Theme } from "@radix-ui/themes";
import "@radix-ui/themes/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Invoice Compliance", template: "%s | Invoice Compliance" },
  description: "Check billed hours and client requirements before sending an invoice.",
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#f5f5ef" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Theme accentColor="teal" grayColor="sand" radius="small">{children}</Theme></body></html>;
}
