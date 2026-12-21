"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ease } from "@/lib/motion-tokens";

/**
 * Page transition shell. Next.js remounts template.tsx on every route
 * change, so each navigation gets a short fade/rise entrance plus a
 * violet progress sweep along the top edge. Transform/opacity only —
 * no layout shift, navigation is never blocked, and reduced-motion
 * users get an instant, static page.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <>{children}</>;
  }

  return (
    <>
      <motion.div
        key={`progress-${pathname}`}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-[2px] origin-left bg-gradient-to-r from-brand-600 via-brand-300 to-brand-500 shadow-[0_0_12px_rgba(100,59,234,0.65)]"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{
          scaleX: { duration: 0.45, ease: ease.out },
          opacity: { duration: 0.25, delay: 0.4, ease: "easeOut" },
        }}
      />
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: ease.out }}
      >
        {children}
      </motion.div>
    </>
  );
}
