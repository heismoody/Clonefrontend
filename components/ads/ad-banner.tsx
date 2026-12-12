"use client";

import { useEffect, useRef } from "react";
import { adsConfig, hasBannerAds, type BannerUnit } from "@/lib/ads/config";
import { cn } from "@/lib/utils";

const DESKTOP_QUERY = "(min-width: 768px)";

declare global {
  interface Window {
    atOptions?: Record<string, unknown>;
  }
}

/**
 * Adsterra banners are embedded the way Adsterra's own snippet does it:
 * set the global `atOptions`, then run the invoke script, which draws the ad
 * next to itself. Because `atOptions` is one global, banners load one at a
 * time: the next starts only after the previous script has run.
 */
let queue: Promise<void> = Promise.resolve();

function loadBanner(host: HTMLElement, { key, src, width, height }: BannerUnit): void {
  queue = queue.then(
    () =>
      new Promise<void>((resolve) => {
        if (!host.isConnected) return resolve();
        window.atOptions = { key, format: "iframe", height, width, params: {} };
        const script = document.createElement("script");
        script.src = src;
        script.dataset.cfasync = "false";
        script.onload = script.onerror = () => resolve();
        // Never let one stuck script hold back every other banner.
        setTimeout(resolve, 5000);
        host.appendChild(script);
      }),
  );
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
  const configured = hasBannerAds();

  useEffect(() => {
    const el = hostRef.current;
    if (!configured || !el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const unit = pickUnit(window.matchMedia(DESKTOP_QUERY).matches);
        if (unit) loadBanner(el, unit);
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.replaceChildren();
    };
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
      />
    </aside>
  );
}
