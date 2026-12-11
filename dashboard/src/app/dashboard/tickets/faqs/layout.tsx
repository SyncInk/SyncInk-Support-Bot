import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • FAQs",
  description:
    "Frequently asked questions covering private-thread ticket setup, category permissions, claiming workflows, and transcripts.",
  path: "/dashboard/tickets/faqs",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot FAQs",
});

export default function TicketFaqsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
