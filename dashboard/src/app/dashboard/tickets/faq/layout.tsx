import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • FAQ",
  description:
    "Frequently asked questions covering private-thread ticket setup, category permissions, claiming workflows, and transcripts.",
  path: "/dashboard/tickets/faq",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot FAQ",
});

export default function TicketFaqLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
