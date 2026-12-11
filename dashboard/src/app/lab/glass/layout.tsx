import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Optical Glass Calibration Lab",
  robots: {
    index: false,
    follow: false,
  },
};

export default function GlassLabLayout({ children }: { children: React.ReactNode }) {
  return children;
}
