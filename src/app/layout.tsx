import type { Metadata } from "next";
import { Geist, Geist_Mono, Funnel_Display } from "next/font/google";
import { Suspense } from "react";
import { BottomBar } from "@/components/BottomBar";
import { AutoCloseDetails } from "@/components/AutoCloseDetails";
import { CurrencyRestore } from "@/components/CurrencyRestore";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const funnelDisplay = Funnel_Display({
  variable: "--font-funnel-display",
  subsets: ["latin"],
});

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const description =
  "Compare VPS and dedicated server plans across hosting providers by real CPU benchmarks, RAM, disk, network speed, traffic, and DDoS protection — normalized to EUR/month, not marketing copy.";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: { default: "Hosting Compare — real specs, not marketing copy", template: "%s · Hosting Compare" },
  description,
  keywords: ["vps hosting", "dedicated server hosting", "hosting comparison", "cpu benchmark", "cheap vps", "server hosting price comparison"],
  openGraph: {
    title: "Hosting Compare",
    description,
    type: "website",
    siteName: "Hosting Compare",
  },
  twitter: {
    card: "summary",
    title: "Hosting Compare",
    description,
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${funnelDisplay.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans pb-24">
        <AutoCloseDetails />
        <Suspense fallback={null}>
          <CurrencyRestore />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <BottomBar />
        </Suspense>
      </body>
    </html>
  );
}
