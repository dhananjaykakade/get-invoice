import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Invoice Compliance", template: "%s | Invoice Compliance" },
  description: "Check billed hours and client requirements before sending an invoice.",
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#f7f8fa" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
