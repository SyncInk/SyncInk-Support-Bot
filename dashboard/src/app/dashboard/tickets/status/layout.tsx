import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • System Status",
  description:
    "Live operational status, latency telemetry, and uptime health for SyncInk Ticket Bot services and transcript delivery.",
  path: "/dashboard/tickets/status",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot System Status",
});

export default function TicketStatusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
