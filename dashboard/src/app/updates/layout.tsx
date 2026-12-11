import { buildPageMetadata } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Updates & Changelog",
  description:
    "Latest updates, changelogs, and release notes across the entire SyncInk ecosystem — Audia AI, SyncInk Radio, Ticket Bot, Voice Bot, and Support & Security Bot.",
  path: "/updates",
  ogKey: "updates",
  ogAlt: "SyncInk Ecosystem Updates & Changelog",
});

export default function UpdatesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
