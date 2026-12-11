import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Owner Admin Control Panel",
  description:
    "Exclusive administration, role-based access control, and ecosystem management for the SyncInk Owner.",
  path: "/dashboard/admin",
  ogKey: "default",
  noIndex: true,
});

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
