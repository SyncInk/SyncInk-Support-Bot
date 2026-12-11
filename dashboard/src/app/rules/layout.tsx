import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Community Rules & Platform Guidelines",
  description:
    "Official community standards, Discord bot conduct guidelines, and server management rules for the SyncInk ecosystem.",
  path: "/rules",
  ogKey: "default",
  ogAlt: "SyncInk Community Rules & Platform Guidelines",
});

export default function RulesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
