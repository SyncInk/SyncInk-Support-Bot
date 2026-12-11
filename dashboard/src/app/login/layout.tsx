import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Sign In with Discord",
  description:
    "Authenticate cleanly with Discord OAuth2 to manage SyncInk Ticket, Voice, Radio, and Staff portals.",
  path: "/login",
  ogKey: "default",
  noIndex: true,
});

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
