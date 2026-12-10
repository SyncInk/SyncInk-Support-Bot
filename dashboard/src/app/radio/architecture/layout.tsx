import type { Metadata } from "next";
import { safeJsonLdString } from "@/lib/security";

export const metadata: Metadata = {
  title: "SyncInk Radio Architecture • System Blueprint & Developer Guide",
  description:
    "Explore how SyncInk Radio really works across Cloudflare edge routing, Discord Gateway & DAVE E2EE voice transport, Audia AI autoplay, unified 1Hz WebSockets, Spotify PKCE, and dual PostgreSQL/SQLite persistence. Closed-source software documented openly for Discord developers.",
  alternates: {
    canonical: "https://syncink.site/radio/architecture",
  },
  openGraph: {
    title: "SyncInk Radio Architecture • System Blueprint & Developer Guide",
    description:
      "Interactive system architecture and module explorer for SyncInk Radio. Built to help Discord developers understand multi-layer voice, AI autoplay, and dashboard engineering (proprietary source code remains closed-source).",
    url: "https://syncink.site/radio/architecture",
    siteName: "SyncInk",
    images: [
      {
        url: "https://syncink.site/downloads/radio-architecture/syncink-radio-architecture.png",
        width: 3360,
        height: 2520,
        alt: "SyncInk Radio Verified System Architecture Diagram",
        type: "image/png",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SyncInk Radio Architecture • How It Really Works",
    description:
      "Interactive 6-layer architecture blueprint of SyncInk Radio for Discord developers (closed-source reference).",
    images: [
      "https://syncink.site/downloads/radio-architecture/syncink-radio-architecture.png",
    ],
  },
};

const radioArchJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "TechArticle",
      "@id": "https://syncink.site/radio/architecture#article",
      url: "https://syncink.site/radio/architecture",
      headline: "SyncInk Radio — Verified Production System Architecture",
      description:
        "Comprehensive 6-layer system architecture breakdown of SyncInk Radio for Discord bot developers. SyncInk Radio itself is closed-source; structural engineering patterns are published as an educational developer reference.",
      isAccessibleForFree: true,
      author: {
        "@type": "Organization",
        "@id": "https://syncink.site/#organization",
        name: "SyncInk",
        email: "support@syncink.site",
        url: "https://syncink.site/",
      },
    },
  ],
};

export default function RadioArchitectureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(radioArchJsonLd) }}
      />
      {children}
    </>
  );
}
