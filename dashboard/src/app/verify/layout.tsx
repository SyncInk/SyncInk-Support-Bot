import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Security Checkpoint | SyncInk Support Server Verification",
  description: "Official identity verification portal for the SyncInk Support Discord community.",
  path: "/verify",
  ogKey: "default",
  ogAlt: "SyncInk Security Checkpoint",
  noIndex: true,
});

export default function VerifyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
