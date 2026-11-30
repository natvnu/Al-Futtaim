import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Al-Futtaim Home Concierge | A home, considered",
  description: "Unofficial concept prototype of a personal concierge across Al-Futtaim businesses. Not an official Al-Futtaim website.",
  // A public prototype under a real company's name should not show up in search results as if it were official.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}