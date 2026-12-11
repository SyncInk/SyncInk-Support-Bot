import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Service",
  description:
    "Official terms and conditions governing the use of SyncInk Discord bots, web dashboards, transcripts, and community services.",
  path: "/terms",
  ogKey: "default",
  ogAlt: "SyncInk Terms of Service",
});

export default function TermsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
