import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AutoGeM — AI Seller Workspace",
  description: "A transparent AI-assisted workspace for GeM sellers."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
