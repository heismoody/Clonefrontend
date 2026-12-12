/**
 * Adsterra ad units.
 *
 * Every value here ends up in the public page source anyway, so this file is
 * committed rather than read from env vars: deploying never depends on a
 * server-side variable being set. A unit left as null renders nothing.
 *
 * Where each value comes from (Adsterra → Websites → Get code):
 *
 *   Banner     'key': 'KEY', 'width', 'height' from atOptions, plus the
 *              second <script>'s src → { key, src, width, height }
 *   Native     <script src="//HOST/HASH/invoke.js"> + <div id="container-HASH">
 *              → { src: "https://HOST/HASH/invoke.js", containerId: "container-HASH" }
 *   Social Bar / Popunder   <script src="//HOST/aa/bb/cc/HASH.js">
 *              → { src: "https://HOST/aa/bb/cc/HASH.js" }
 */

export interface BannerUnit {
  key: string;
  /** Full src of the snippet's second <script>. */
  src: string;
  width: number;
  height: number;
}

export interface NativeUnit {
  src: string;
  containerId: string;
}

export interface ScriptUnit {
  src: string;
}

interface AdsConfig {
  /** Master switch: false removes every ad from the site. */
  enabled: boolean;
  banners: {
    /** 728×90, shown on tablets and desktops. */
    leaderboard: BannerUnit | null;
    /** 320×50, shown on phones. */
    mobile: BannerUnit | null;
  };
  /** Card-style ad shown at the bottom of title pages. */
  native: NativeUnit | null;
  /** Floating notification-style unit; site-wide. */
  socialBar: ScriptUnit | null;
  /** Opens an ad tab behind the site on a click; site-wide, most intrusive. */
  popunder: ScriptUnit | null;
}

export const adsConfig: AdsConfig = {
  enabled: true,
  banners: {
    leaderboard: {
      key: "c5a3ec4efed020f73658d914c445fe10",
      src: "https://bancadeltempoidea.org/22/c5a3ec4efed020f73658d914c445fe10",
      width: 728,
      height: 90,
    },
    mobile: {
      key: "ed93a69e097c4f7d360ed005458d6756",
      src: "https://bancadeltempoidea.org/22/ed93a69e097c4f7d360ed005458d6756",
      width: 320,
      height: 50,
    },
  },
  native: null,
  socialBar: null,
  popunder: null,
};

/** True when at least one banner unit is set up and ads are on. */
export function hasBannerAds(): boolean {
  return adsConfig.enabled && Boolean(adsConfig.banners.leaderboard || adsConfig.banners.mobile);
}

/** Pages where no ad is shown (account and auth screens). */
export const AD_FREE_PREFIXES = ["/login", "/register", "/dashboard"];
