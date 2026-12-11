import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "SyncInk Ticket Bot • Terms of Service",
  description:
    "Official Terms of Service for using the SyncInk Ticket Bot, dashboard configuration tools, and web transcript storage.",
  path: "/dashboard/tickets/terms",
  ogKey: "tickets",
  ogAlt: "SyncInk Ticket Bot Terms of Service",
});

export default function TicketTermsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
