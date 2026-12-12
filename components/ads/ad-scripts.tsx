"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { adsConfig, AD_FREE_PREFIXES } from "@/lib/ads/config";

/** Site-wide Adsterra units (Social Bar, Popunder), loaded after the page is interactive. */
export function AdScripts() {
  const pathname = usePathname();
  if (!adsConfig.enabled) return null;
  if (AD_FREE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  const { socialBar, popunder } = adsConfig;
  return (
    <>
      {popunder && <Script id="ad-popunder" src={popunder.src} strategy="afterInteractive" />}
      {socialBar && <Script id="ad-social-bar" src={socialBar.src} strategy="lazyOnload" />}
    </>
  );
}
