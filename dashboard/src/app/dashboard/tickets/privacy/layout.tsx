import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • Privacy Policy",
  description:
    "Official Privacy Policy explaining how SyncInk Ticket Bot handles Discord server settings, ticket metadata, and encrypted transcripts.",
  path: "/dashboard/tickets/privacy",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot Privacy Policy",
});

export default function TicketPrivacyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
