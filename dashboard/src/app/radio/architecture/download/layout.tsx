import type { Metadata } from "next";
import { safeJsonLdString } from "@/lib/security";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Download SyncInk Radio Architecture Pack • PNG, SVG, Mermaid, Docs & JSON",
  description:
    "Download SyncInk Radio's verified 6-layer system architecture in Ultra-HD PNG (3360x2520), vector SVG, Mermaid script, Markdown developer guide, and JSON topology. Closed-source bot architecture shared to help Discord developers.",
  path: "/radio/architecture/download",
  ogKey: "architecture",
  ogAlt: "Download SyncInk Radio Architecture Blueprint",
});

const downloadJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://syncink.site/radio/architecture/download#webpage",
      url: "https://syncink.site/radio/architecture/download",
      name: "Download SyncInk Radio Architecture Pack",
      description:
        "Offline architecture diagrams and engineering guide for SyncInk Radio. SyncInk Radio is closed-source; diagrams are provided for Discord developers.",
      isPartOf: {
        "@type": "WebSite",
        "@id": "https://syncink.site/#website",
        name: "SyncInk",
        url: "https://syncink.site/",
      },
    },
  ],
};

export default function RadioArchitectureDownloadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(downloadJsonLd) }}
      />
      {children}
    </>
  );
}
