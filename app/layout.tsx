import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Milk Ledger Dashboard",
  description: "Online milk delivery ledger with customers, payments, and dues."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
