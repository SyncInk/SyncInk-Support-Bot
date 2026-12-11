import type { Metadata } from "next";
import { safeJsonLdString } from "@/lib/security";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Radio Architecture • System Blueprint & Developer Guide",
  description:
    "Explore how SyncInk Radio really works across Cloudflare edge routing, Discord Gateway & DAVE E2EE voice transport, Audia AI autoplay, unified 1Hz WebSockets, Spotify PKCE, and dual PostgreSQL/SQLite persistence. Closed-source software documented openly for Discord developers.",
  path: "/radio/architecture",
  ogKey: "architecture",
  ogAlt: "SyncInk Radio System Architecture Diagram",
  type: "article",
});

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
