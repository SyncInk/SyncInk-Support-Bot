import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Security Telemetry & Shield Console",
  description:
    "Autonomous anti-raid dampening, quarantine isolation, and moderation forensics console for SyncInk Support.",
  path: "/dashboard/security",
  ogKey: "default",
  noIndex: true,
});

export default function SecurityDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
