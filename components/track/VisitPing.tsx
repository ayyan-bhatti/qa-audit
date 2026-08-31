"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Fires a fire-and-forget page-view beacon on mount / route change, for the
 * admin dashboard's "visits this week" count. Skips /admin so the owner's own
 * dashboard use doesn't inflate visitor numbers.
 */
export function VisitPing() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    try {
      fetch("/api/track/visit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ path: pathname }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      /* ignore */
    }
  }, [pathname]);

  return null;
}
