import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Audia AI by SyncInk • Official Product Specification & Architecture",
  description:
    "Official product release and technical specification for Audia AI by SyncInk — the next-generation intelligent music assistant powering SyncInk Radio with parametric taste modeling, six-stage real-time learning, and cycle-free AutoPlay.",
  path: "/audia",
  ogKey: "audia",
  ogAlt: "Audia AI by SyncInk Technical Specification",
  type: "article",
});

export default function AudiaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
