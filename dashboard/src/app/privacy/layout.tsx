import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy",
  description:
    "Official privacy policy for the SyncInk Discord Bot Ecosystem. Learn how we handle Discord user data, encrypted transcripts, and privacy rights.",
  path: "/privacy",
  ogKey: "default",
  ogAlt: "SyncInk Privacy Policy",
});

export default function PrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
