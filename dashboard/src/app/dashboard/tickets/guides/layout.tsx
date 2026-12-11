import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • Setup Guides",
  description:
    "Step-by-step Discord setup guides for SyncInk Ticket panels, custom categories, staff claim permissions, and transcripts.",
  path: "/dashboard/tickets/guides",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot Setup Guides",
});

export default function TicketGuidesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
