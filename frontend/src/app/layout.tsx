import type { Metadata } from "next";
import { Schibsted_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { Toaster } from "sonner";
import { OfflineNotice } from "@/components/OfflineNotice";
import { MotionPreferences } from "@/components/motion/MotionPreferences";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AetherAuth: sign in by how you type",
  description:
    "A typing-rhythm sign-in demo. The server learns how long you hold each key and the pause between keys, then checks it at sign-in.",
  other: {
    "theme-color": "#000000",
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
      className={`${schibsted.variable} ${jetbrainsMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col relative">
        <a href="#main-content" className="skip-to-content">Skip to main content</a>
        <ServiceWorkerRegistration />
        <OfflineNotice />
        <main id="main-content" className="flex-1 relative z-10" role="main">
          <MotionPreferences>{children}</MotionPreferences>
        </main>
        <Toaster theme="dark" position="bottom-right" />
        <div aria-live="polite" aria-atomic="true" className="sr-only" id="a11y-announcer" />
        {process.env.VERCEL ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}

