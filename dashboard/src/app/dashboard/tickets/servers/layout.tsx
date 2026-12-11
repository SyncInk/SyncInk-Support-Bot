import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Select Server • SyncInk Ticket Bot",
  description: "Choose a Discord server to configure SyncInk Ticket panels, transcripts, and roles.",
  path: "/dashboard/tickets/servers",
  ogKey: "tickets",
  noIndex: true,
});

export default function TicketServersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
