import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { safeJsonLdString } from "@/lib/security";
import { LiquidProvider } from "@/components/liquid/LiquidProvider";
import { SUPPORT_SERVER_INVITE_URL } from "@/lib/invites";
import "./globals.css";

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

export const viewport: Viewport = {
  themeColor: "#050609",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://syncink.site"),
  title: {
    default: "SyncInk — Discord Bots, Automation & Community Tools",
    template: "%s | SyncInk",
  },
  description:
    "SyncInk builds professional Discord bots, automation tools, dashboards and community solutions for modern online communities.",
  keywords: [
    "SyncInk",
    "SyncInk bot",
    "syncink.site",
    "Discord bots",
    "Discord ticket bot",
    "Discord voice bot",
    "Discord radio bot",
    "Discord music bot",
    "Discord security bot",
    "Audia AI AutoPlay",
    "Discord automation",
    "Discord community tools",
    "temporary voice channels",
    "server protection",
  ],
  authors: [{ name: "SyncInk Operations Team", url: "https://syncink.site" }],
  creator: "SyncInk",
  publisher: "SyncInk",
  alternates: {
    canonical: "https://syncink.site",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "SyncInk — Discord Bots, Automation & Community Tools",
    description:
      "SyncInk builds professional Discord bots, automation tools, dashboards and community solutions for modern online communities.",
    url: "https://syncink.site",
    siteName: "SyncInk",
    images: [
      {
        url: "https://syncink.site/og/default.png",
        width: 1200,
        height: 630,
        alt: "SyncInk — Discord Bots & Community Tools",
        type: "image/png",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SyncInk — Discord Bots, Automation & Community Tools",
    description:
      "SyncInk builds professional Discord bots, automation tools, dashboards and community solutions for modern online communities.",
    images: ["https://syncink.site/og/default.png"],
    creator: "@SyncInk",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  category: "technology",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://syncink.site/#organization",
        name: "SyncInk",
        url: "https://syncink.site/",
        logo: {
          "@type": "ImageObject",
          url: "https://syncink.site/favicon.png",
          width: 512,
          height: 512,
        },
        email: "support@syncink.site",
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: "support@syncink.site",
        },
        sameAs: [
          SUPPORT_SERVER_INVITE_URL,
        ],
        description:
          "SyncInk builds professional Discord bots, automation tools, dashboards and community solutions for modern online communities.",
      },
      {
        "@type": "WebSite",
        "@id": "https://syncink.site/#website",
        url: "https://syncink.site/",
        name: "SyncInk",
        publisher: {
          "@id": "https://syncink.site/#organization",
        },
        description:
          "Official SyncInk Discord Bot Ecosystem and Unified Multi-Bot Console.",
      },
      {
        "@type": "SoftwareApplication",
        name: "SyncInk Ticket Bot",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Discord",
        url: "https://syncink.site",
        description:
          "Enterprise Discord support ticket bot with private thread isolation, customizable categories, and encrypted HTML transcripts.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "SoftwareApplication",
        name: "SyncInk Voice Bot",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Discord",
        url: "https://syncink.site",
        description:
          "Dynamic temporary voice channel manager with join-to-create generator hubs, user permissions, and automatic cleanup.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "SoftwareApplication",
        name: "SyncInk Support Bot",
        applicationCategory: "SecurityApplication",
        operatingSystem: "Discord",
        url: "https://syncink.site",
        description:
          "Real-time raid dampener, automated quarantine, and automod defense bot for community security.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  };

  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="alternate icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-[#050609] text-[#f4f6ff] font-sans antialiased overflow-x-clip selection:bg-[#643bea] selection:text-[#f4f6ff]">
        <LiquidProvider>{children}</LiquidProvider>
      </body>
    </html>
  );
}
