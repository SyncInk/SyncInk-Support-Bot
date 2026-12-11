import type { Metadata } from "next";
import { safeJsonLdString } from "@/lib/security";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "About SyncInk • Discord Bot Ecosystem & Architecture",
  description:
    "Learn about SyncInk, our mission, and the engineering principles behind our Discord bot infrastructure, including private-thread tickets, dynamic temporary voice channels, and community security.",
  path: "/about",
  ogKey: "about",
  ogAlt: "About SyncInk Platform Architecture",
});

const aboutJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": "https://syncink.site/about#webpage",
      url: "https://syncink.site/about",
      name: "About SyncInk • Discord Bot Ecosystem & Architecture",
      description:
        "Learn about SyncInk, our mission, and the engineering principles behind our Discord bot infrastructure, including private-thread tickets, dynamic temporary voice channels, and community security.",
      isPartOf: {
        "@type": "WebSite",
        "@id": "https://syncink.site/#website",
        name: "SyncInk",
        url: "https://syncink.site/",
      },
      about: {
        "@id": "https://syncink.site/#organization",
      },
    },
    {
      "@type": "Organization",
      "@id": "https://syncink.site/#organization",
      name: "SyncInk",
      url: "https://syncink.site/",
      logo: {
        "@type": "ImageObject",
        url: "https://syncink.site/favicon.png",
      },
      email: "support@syncink.site",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@syncink.site",
      },
      sameAs: [
        "https://discord.gg/PmxfJwmQuB",
      ],
      description:
        "SyncInk builds professional Discord bots, automation tools, dashboards and community solutions for modern online communities.",
    },
  ],
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(aboutJsonLd) }}
      />
      {children}
    </>
  );
}
