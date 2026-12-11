import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Radio Dashboard | High-Fidelity 48kHz Opus & Audia AI Console",
  description:
    "Official management and control console for SyncInk Radio. Monitor high-fidelity 48kHz Opus audio streams, manage 24/7 world radio stations, and configure Audia AI AutoPlay taste models.",
  path: "/dashboard/radio",
  ogKey: "radio",
  ogAlt: "SyncInk Radio Console",
});

export default function RadioDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
