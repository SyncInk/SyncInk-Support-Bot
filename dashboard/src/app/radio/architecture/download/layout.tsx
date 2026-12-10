import type { Metadata } from "next";
import { safeJsonLdString } from "@/lib/security";

export const metadata: Metadata = {
  title: "Download SyncInk Radio Architecture Pack • PNG, SVG, Mermaid, Docs & JSON",
  description:
    "Download SyncInk Radio's verified 6-layer system architecture in Ultra-HD PNG (3360x2520), vector SVG, Mermaid script, Markdown developer guide, and JSON topology. Closed-source bot architecture shared to help Discord developers.",
  alternates: {
    canonical: "https://syncink.site/radio/architecture/download",
  },
  openGraph: {
    title: "Download SyncInk Radio Architecture Pack",
    description:
      "Get offline diagrams and developer handbooks explaining how SyncInk Radio works (closed-source reference for Discord bot builders).",
    url: "https://syncink.site/radio/architecture/download",
    siteName: "SyncInk",
    images: [
      {
        url: "https://syncink.site/downloads/radio-architecture/syncink-radio-architecture.png",
        width: 3360,
        height: 2520,
        alt: "SyncInk Radio Architecture Blueprint Download Preview",
        type: "image/png",
      },
    ],
    type: "website",
  },
};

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
