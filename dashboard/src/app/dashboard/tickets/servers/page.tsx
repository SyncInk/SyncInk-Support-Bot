"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function ServerRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const params = searchParams ? searchParams.toString() : "";
    const target = "/dashboard/tickets" + (params ? `?${params}` : "");
    router.replace(target);
  }, [router, searchParams]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "transparent",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "var(--text-muted, #94a3b8)",
      fontSize: "14px",
      fontFamily: "sans-serif"
    }}>
      <div className="liquid-glass liquid-glass-pill px-5 py-2.5 rounded-full">
        Redirecting to ticket dashboard...
      </div>
    </div>
  );
}

export default function TicketsServersRedirect() {
  return (
    <Suspense fallback={
      <div style={{
        minHeight: "100vh",
        background: "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-muted, #94a3b8)",
        fontSize: "14px",
        fontFamily: "sans-serif"
      }}>
        <div className="liquid-glass liquid-glass-pill px-5 py-2.5 rounded-full">
          Loading...
        </div>
      </div>
    }>
      <ServerRedirectContent />
    </Suspense>
  );
}
