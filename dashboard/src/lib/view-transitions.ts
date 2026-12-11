"use client";

import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

/**
 * Navigates between Next.js App Router routes wrapped in the native
 * View Transitions API (`document.startViewTransition`) when supported and
 * reduced motion is not requested.
 */
export function navigateWithViewTransition(
  router: AppRouterInstance,
  href: string,
  opts?: { scroll?: boolean }
) {
  if (typeof window === "undefined") {
    router.push(href, opts);
    return;
  }

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (!reduced && typeof doc.startViewTransition === "function") {
    doc.startViewTransition(() => {
      router.push(href, opts);
    });
    return;
  }

  router.push(href, opts);
}
