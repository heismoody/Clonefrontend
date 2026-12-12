"use client";

import { useEffect, useRef } from "react";
import { adsConfig } from "@/lib/ads/config";
import { cn } from "@/lib/utils";

/**
 * Adsterra native banner: its script fills a div with a fixed id, so only one
 * may be on a page. The script is re-added on every mount so the unit also
 * renders after client-side navigation.
 */
export function NativeAd({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const unit = adsConfig.enabled ? adsConfig.native : null;

  useEffect(() => {
    const host = hostRef.current;
    if (!unit || !host) return;

    const container = document.createElement("div");
    container.id = unit.containerId;
    const script = document.createElement("script");
    script.async = true;
    script.dataset.cfasync = "false";
    script.src = unit.src;
    host.append(script, container);

    return () => host.replaceChildren();
  }, [unit]);

  if (!unit) return null;

  return (
    <aside aria-label="Sponsored" className={cn("space-y-2", className)}>
      <span className="block text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
        Sponsored
      </span>
      <div ref={hostRef} className="min-h-[120px]" />
    </aside>
  );
}
