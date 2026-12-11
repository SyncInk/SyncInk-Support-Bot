import type { Metadata } from "next";

export type SyncInkOgImageKey =
  | "default"
  | "about"
  | "updates"
  | "audia"
  | "radio"
  | "tickets"
  | "architecture";

interface BuildPageMetadataOptions {
  title: string;
  description: string;
  path: string;
  ogKey?: SyncInkOgImageKey;
  ogAlt?: string;
  type?: "website" | "article";
  noIndex?: boolean;
}

const SITE_URL = "https://syncink.site";

/**
 * Generates consistent SEO metadata ensuring every route carries a unique canonical URL,
 * a dedicated 1200x630 OpenGraph preview card, and `summary_large_image` Twitter metadata.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  ogKey = "default",
  ogAlt,
  type = "website",
  noIndex = false,
}: BuildPageMetadataOptions): Metadata {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonicalUrl = normalizedPath === "/" ? SITE_URL : `${SITE_URL}${normalizedPath}`;
  const imageUrl = `${SITE_URL}/og/${ogKey}.png`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
          },
        }
      : {}),
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "SyncInk",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: ogAlt || title,
          type: "image/png",
        },
      ],
      locale: "en_US",
      type,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
      creator: "@SyncInk",
    },
  };
}
