import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Multi-Bot Console • SyncInk Unified Dashboard",
  description:
    "Unified command center to manage SyncInk Ticket Bot, SyncInk Voice Bot, SyncInk Radio, and SyncInk Support & Security infrastructure.",
  path: "/dashboard",
  ogKey: "default",
  ogAlt: "SyncInk Unified Multi-Bot Console",
});

export default function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
