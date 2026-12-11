import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot Dashboard",
  description:
    "Manage private-thread support ticket panels, staff claim routing, categories, and encrypted HTML transcripts.",
  path: "/dashboard/tickets",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot Dashboard",
});

export default function TicketsDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
