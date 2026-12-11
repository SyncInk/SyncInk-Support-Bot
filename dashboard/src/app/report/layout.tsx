import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Incident & Data Loss Recovery Desk",
  description:
    "Report bot disruptions, missing ticket transcripts, accidental wipes, or critical bot issues. Connect directly with SyncInk administrators and server owners via real-time recovery chat.",
  path: "/report",
  ogKey: "default",
  ogAlt: "SyncInk Data Loss Recovery & Incident Desk",
});

export default function ReportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
