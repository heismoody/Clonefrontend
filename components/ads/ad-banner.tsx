"use client";

import { useEffect, useRef, useState } from "react";
import { adsConfig, hasBannerAds, type BannerUnit } from "@/lib/ads/config";
import { cn } from "@/lib/utils";

const DESKTOP_QUERY = "(min-width: 768px)";

/**
 * Adsterra banner ads read one global `atOptions` object, so two banners on a
 * page would overwrite each other. Each banner therefore runs in its own
 * srcdoc iframe: same origin as the page (Adsterra can still see which site
 * it is on), but with its own globals.
 */
function bannerDocument({ key, src, width, height }: BannerUnit): string {
  const options = JSON.stringify({ key, format: "iframe", height, width, params: {} });
  return `<!doctype html><html><head><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body><script>atOptions=${options};</script><script data-cfasync="false" src="${src}"></script></body></html>`;
}

/** Picks the unit for this screen: the phone unit below 768px, else the leaderboard. */
function pickUnit(isDesktop: boolean): BannerUnit | null {
  const { leaderboard, mobile } = adsConfig.banners;
  if (isDesktop) return leaderboard ?? mobile;
  return mobile;
}

/**
 * Responsive banner slot. Loads only when it scrolls near the viewport, so
 * impressions are counted where people can actually see them, and reserves
 * its size up front so the page does not jump when the ad arrives.
 */
export function AdBanner({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<BannerUnit | null>(null);
  const configured = hasBannerAds();

  useEffect(() => {
    const el = hostRef.current;
    if (!configured || !el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setUnit(pickUnit(window.matchMedia(DESKTOP_QUERY).matches));
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [configured]);

  if (!configured) return null;

  const { leaderboard, mobile } = adsConfig.banners;

  return (
    <aside
      aria-label="Advertisement"
      className={cn("flex flex-col items-center gap-1", !mobile && "max-md:hidden", className)}
    >
      <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
        Advertisement
      </span>
      <div
        ref={hostRef}
        className={cn(
          "flex max-w-full items-center justify-center overflow-hidden rounded-md bg-white/[0.03]",
          // Reserve the slot's size before the ad loads (no layout shift).
          mobile ? "h-[50px] w-[320px]" : "h-[90px] w-[728px]",
          leaderboard && "md:h-[90px] md:w-[728px]",
        )}
      >
        {unit && (
          <iframe
            title="Advertisement"
            srcDoc={bannerDocument(unit)}
            width={unit.width}
            height={unit.height}
            scrolling="no"
            className="block border-0"
          />
        )}
      </div>
    </aside>
  );
}
