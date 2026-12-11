import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Member Applications Admin Console",
  description:
    "Administrator and Staff management console for reviewing, inspecting, and managing member applications for SyncInk.",
  path: "/dashboard/applications",
  ogKey: "default",
  noIndex: true,
});

export default function ApplicationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
