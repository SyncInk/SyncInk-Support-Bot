import type { Metadata } from "next";
import { NotFoundClient } from "@/components/NotFoundClient";

export const metadata: Metadata = {
  title: "404 — Page not found",
  description:
    "The page you requested could not be found on SyncInk. Browse active destinations including updates, FAQ, Audia AI, and the incident desk.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return <NotFoundClient />;
}
