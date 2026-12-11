import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Join the Team • Staff & Developer Applications",
  description:
    "Apply to join the SyncInk Operations, Community Support, or Engineering team. Help build and support Discord tools for active online communities.",
  path: "/apply",
  ogKey: "default",
  ogAlt: "Join the SyncInk Team",
});

export default function ApplyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
