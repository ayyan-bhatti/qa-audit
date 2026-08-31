import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import "./globals.css";
import { VisitPing } from "@/components/track/VisitPing";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SiteAuditor — A credit score for your website",
    template: "%s · SiteAuditor",
  },
  description:
    "Audit any website for performance, accessibility, SEO, and security. Get a scored report card in seconds — no account required.",
  keywords: [
    "website audit",
    "lighthouse",
    "accessibility",
    "SEO",
    "web performance",
    "security headers",
  ],
  openGraph: {
    title: "SiteAuditor — A credit score for your website",
    description:
      "Audit any website for performance, accessibility, SEO, and security. Get a scored report card in seconds.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-background font-sans">
        <VisitPing />
        {children}
      </body>
    </html>
  );
}
