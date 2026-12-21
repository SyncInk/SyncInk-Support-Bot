"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-[11px] font-mono uppercase tracking-widest text-purple-300">SyncInk</p>
      <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
        Something went wrong
      </h1>
      <p className="text-sm text-slate-400 max-w-md leading-relaxed">
        This page hit an unexpected error. Try again, or head back home — if it
        keeps happening, report it via the Incident Desk.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
        <button
          type="button"
          onClick={reset}
          className="h-10 px-5 rounded-full text-sm font-medium bg-purple-500/90 hover:bg-purple-500 text-white transition-colors touch-manipulation"
        >
          Try again
        </button>
        <Link
          href="/"
          className="h-10 px-5 inline-flex items-center rounded-full text-sm font-medium bg-white/[0.06] border border-white/[0.12] text-white hover:bg-white/[0.1] transition-colors touch-manipulation"
        >
          Return home
        </Link>
      </div>
    </div>
  );
}
