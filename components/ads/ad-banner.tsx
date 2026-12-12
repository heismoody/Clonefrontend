"use client";

import { useEffect, useRef, useState } from "react";
import { adsConfig, hasBannerAds, type BannerUnit } from "@/lib/ads/config";
import { cn } from "@/lib/utils";

const DESKTOP_QUERY = "(min-width: 768px)";
/** How long a loaded script gets to draw its ad before the slot is given up. */
const FILL_TIMEOUT_MS = 4000;
/** How long a script may take to load before it counts as blocked. */
const LOAD_TIMEOUT_MS = 5000;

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
let queue: Promise<unknown> = Promise.resolve();

/** Resolves true once the script has run, false if it was blocked or timed out. */
function loadBanner(host: HTMLElement, { key, src, width, height }: BannerUnit): Promise<boolean> {
  const loaded = queue.then(
    () =>
      new Promise<boolean>((resolve) => {
        if (!host.isConnected) return resolve(false);
        window.atOptions = { key, format: "iframe", height, width, params: {} };
        const script = document.createElement("script");
        script.src = src;
        script.dataset.cfasync = "false";
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        // Never let one stuck script hold back every other banner.
        setTimeout(() => resolve(false), LOAD_TIMEOUT_MS);
        host.appendChild(script);
      }),
  );
  queue = loaded;
  return loaded;
}

/** Resolves true as soon as the ad's iframe appears in the slot. */
function waitForAd(host: HTMLElement): Promise<boolean> {
  return new Promise((resolve) => {
    if (host.querySelector("iframe")) return resolve(true);
    const observer = new MutationObserver(() => {
      if (!host.querySelector("iframe")) return;
      finish(true);
    });
    const timer = setTimeout(() => finish(false), FILL_TIMEOUT_MS);
    function finish(filled: boolean) {
      observer.disconnect();
      clearTimeout(timer);
      resolve(filled);
    }
    observer.observe(host, { childList: true, subtree: true });
  });
}

/** Picks the unit for this screen: the phone unit below 768px, else the leaderboard. */
function pickUnit(isDesktop: boolean): BannerUnit | null {
  const { leaderboard, mobile } = adsConfig.banners;
  if (isDesktop) return leaderboard ?? mobile;
  return mobile;
}

interface AdBannerProps {
  className?: string;
  /** Called when no ad could be shown (ad blocker, network error, no fill). */
  onEmpty?: () => void;
}

/**
 * Responsive banner slot. Loads only when it scrolls near the viewport, so
 * impressions are counted where people can actually see them, and reserves
 * its size up front so the page does not jump when the ad arrives. If no ad
 * arrives (most often an ad blocker), the whole slot disappears instead of
 * leaving an empty "Advertisement" box.
 */
export function AdBanner({ className, onEmpty }: AdBannerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onEmptyRef = useRef(onEmpty);
  const [empty, setEmpty] = useState(false);
  const configured = hasBannerAds();

  useEffect(() => {
    onEmptyRef.current = onEmpty;
  }, [onEmpty]);

  useEffect(() => {
    const el = hostRef.current;
    if (!configured || !el) return;
    let cancelled = false;

    const giveUp = () => {
      if (cancelled) return;
      setEmpty(true);
      onEmptyRef.current?.();
    };

    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const unit = pickUnit(window.matchMedia(DESKTOP_QUERY).matches);
        if (!unit) return;
        const loaded = await loadBanner(el, unit);
        if (!loaded || !(await waitForAd(el))) giveUp();
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
      el.replaceChildren();
    };
  }, [configured]);

  if (!configured) return null;

  const { leaderboard, mobile } = adsConfig.banners;

  return (
    <aside
      aria-label="Advertisement"
      // Hidden, not unmounted, so the cleanup above still owns the slot.
      hidden={empty}
      className={cn(
        "flex flex-col items-center gap-1",
        !mobile && "max-md:hidden",
        empty && "!hidden",
        className,
      )}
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
