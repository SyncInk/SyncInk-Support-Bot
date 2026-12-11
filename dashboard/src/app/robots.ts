import { MetadataRoute } from "next";

const ALLOW_PATHS = [
  "/",
  "/about",
  "/updates",
  "/audia",
  "/faq",
  "/rules",
  "/terms",
  "/privacy",
  "/apply",
  "/report",
  "/radio/architecture",
  "/radio/architecture/download",
  "/dashboard/radio",
  "/dashboard/tickets/terms",
  "/dashboard/tickets/privacy",
  "/dashboard/tickets/faq",
  "/dashboard/tickets/faqs",
  "/dashboard/tickets/guides",
  "/dashboard/tickets/status",
];

const DISALLOW_PATHS = [
  "/dashboard/admin",
  "/dashboard/applications",
  "/dashboard/security",
  "/dashboard/tickets/servers",
  "/dashboard/tickets/transcripts",
  "/api/",
  "/login",
  "/verify",
  "/surprise2027",
  "/jinaa2027-02-23",
  "/lab/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
      {
        userAgent: [
          "Googlebot",
          "Bingbot",
          "Applebot",
          "DuckDuckBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "GPTBot",
          "PerplexityBot",
          "Google-Extended",
          "ClaudeBot",
          "anthropic-ai",
          "cohere-ai",
        ],
        allow: ALLOW_PATHS,
        disallow: DISALLOW_PATHS,
      },
    ],
    sitemap: "https://syncink.site/sitemap.xml",
    host: "https://syncink.site",
  };
}
