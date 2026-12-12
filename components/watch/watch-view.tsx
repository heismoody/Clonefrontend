"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Play, X } from "lucide-react";
import { getSeasonDetailsAction } from "@/app/actions/tmdb";
import { getImageUrl } from "@/lib/tmdb/image";
import { cn } from "@/lib/utils";
import type { MediaType } from "@/lib/player/provider";
import { recordProgress, resumePosition } from "@/lib/progress/progress";
import {
  getProgressEntries,
  updateProgressEntries,
} from "@/lib/progress/store";
import {
  PlayerUnavailable,
  type MediaSummary,
} from "@/components/watch/player-unavailable";
import { AdBanner } from "@/components/ads/ad-banner";

/**
 * Fallback timeout: if the Vidbolt `ready` postMessage never arrives within
 * this window, we assume the player is stuck and show the fallback screen.
 */
const LOAD_TIMEOUT_MS = 20_000;

const VIDBOLT_ORIGIN = "https://vidbolt.pro";

/** Save progress at most this often during playback. */
const SAVE_INTERVAL_SECONDS = 15;

const isPlaybackSeconds = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

// ─── Vidbolt postMessage types ───────────────────────────────────────────────

interface VbReadyEvent    { type: "ready" }
interface VbPlayEvent     { type: "play" }
interface VbPauseEvent    { type: "pause" }
interface VbTimeEvent     { type: "timeupdate"; time: number }
interface VbDurationEvent { type: "durationchange"; duration: number }
interface VbEndedEvent    { type: "ended" }

interface VbMobilePanelOption {
  option: string;
  value: string;
  label: string;
  group: string;
  selected: boolean;
}
interface VbMobilePanelEvent {
  type: "mobile-panel";
  options: VbMobilePanelOption[];
  initialGroup: string;
}

type VbEvent =
  | VbReadyEvent | VbPlayEvent | VbPauseEvent
  | VbTimeEvent  | VbDurationEvent | VbEndedEvent
  | VbMobilePanelEvent;

// ─── Mobile bottom sheet ──────────────────────────────────────────────────────

interface MobileSheetState {
  tabs: Record<string, VbMobilePanelOption[]>;
  tabNames: string[];
  activeTab: string;
}

function MobileSheet({
  sheet,
  onSelect,
  onClose,
}: {
  sheet: MobileSheetState;
  onSelect: (row: VbMobilePanelOption) => void;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState(sheet.activeTab);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-secondary rounded-t-2xl overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <span className="font-semibold text-foreground">Settings</span>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-muted transition-smooth"
            aria-label="Close settings"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        {/* Tabs */}
        {sheet.tabNames.length > 1 && (
          <div className="flex gap-1 px-4 pt-3 overflow-x-auto scrollbar-hide">
            {sheet.tabNames.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-smooth",
                  activeTab === tab
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                )}
              >
                {tab}
              </button>
            ))}
          </div>
        )}

        {/* Options */}
        <div className="max-h-72 overflow-y-auto py-2">
          {(sheet.tabs[activeTab] ?? []).map((row) => (
            <button
              key={`${row.option}-${row.value}`}
              onClick={() => onSelect(row)}
              className={cn(
                "w-full text-left px-5 py-3 text-sm transition-smooth hover:bg-muted/50",
                row.selected ? "text-primary font-semibold" : "text-foreground"
              )}
            >
              {row.label}
              {row.selected && (
                <span className="ml-2 text-xs text-primary">✓</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main exports ─────────────────────────────────────────────────────────────

interface WatchViewProps {
  id: number;
  type: MediaType;
  season?: number;
  episode?: number;
  /** null when the server has already found the player to be down. */
  embedUrl: string | null;
  media: MediaSummary | null;
}

export function WatchView({
  id,
  type,
  season,
  episode,
  embedUrl,
  media,
}: WatchViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const { data: seasonData, isLoading: isSeasonLoading } = useQuery({
    queryKey: ["season", id, season],
    queryFn: () => getSeasonDetailsAction(id, season!),
    enabled: type === "tv" && season !== undefined,
  });

  const handleEpisodeClick = (epNum: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("episode", epNum.toString());
    router.push(`/watch?${params.toString()}`);
  };

  return (
    <div className="flex flex-col lg:flex-row h-full overflow-hidden">
      {/* Player Area */}
      <div className="flex-1 bg-black relative flex flex-col">
        <div className="flex-1 relative">
          <PlayerStage
            key={embedUrl ?? "unavailable"}
            id={id}
            type={type}
            season={season}
            episode={episode}
            embedUrl={embedUrl}
            media={media}
          />
        </div>

        <AdBanner className="shrink-0 border-t border-border bg-background py-2" />

        {/* Mobile Episode List (Horizontal) */}
        {type === "tv" && seasonData && (
          <div className="lg:hidden h-32 border-t border-border bg-background overflow-x-auto flex items-center px-4 gap-4 scrollbar-hide">
            {seasonData.episodes.map((ep) => (
              <button
                key={ep.id}
                onClick={() => handleEpisodeClick(ep.episode_number)}
                className={cn(
                  "flex-shrink-0 w-48 h-24 rounded-md overflow-hidden relative group transition-smooth",
                  episode === ep.episode_number
                    ? "ring-2 ring-primary"
                    : "opacity-70 hover:opacity-100"
                )}
              >
                <img
                  src={getImageUrl(ep.still_path, "w500")}
                  alt={ep.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <span className="text-xs font-bold text-white px-2 text-center line-clamp-2">
                    {ep.episode_number}. {ep.name}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop Sidebar */}
      {type === "tv" && (
        <div className="hidden lg:flex flex-col w-80 border-l border-border bg-background h-full">
          <div className="p-4 border-b border-border">
            <h2 className="font-bold text-lg line-clamp-1">
              {seasonData?.name || "Loading episodes..."}
            </h2>
            <p className="text-sm text-muted-foreground">
              {seasonData?.episodes.length || 0} Episodes
            </p>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {isSeasonLoading ? (
              <div className="p-8 text-center text-muted-foreground">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
                Loading episodes...
              </div>
            ) : (
              <div className="flex flex-col">
                {seasonData?.episodes.map((ep) => (
                  <button
                    key={ep.id}
                    onClick={() => handleEpisodeClick(ep.episode_number)}
                    className={cn(
                      "flex items-start gap-3 p-3 hover:bg-secondary/50 transition-smooth text-left group border-b border-border/50",
                      episode === ep.episode_number && "bg-secondary"
                    )}
                  >
                    <div className="relative flex-shrink-0 w-24 h-14 rounded overflow-hidden">
                      <img
                        src={getImageUrl(ep.still_path, "w500")}
                        alt={ep.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-smooth"
                      />
                      {episode === ep.episode_number && (
                        <div className="absolute inset-0 bg-primary/40 flex items-center justify-center">
                          <Play className="w-6 h-6 text-white fill-current" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm font-semibold line-clamp-1",
                          episode === ep.episode_number
                            ? "text-primary"
                            : "text-foreground"
                        )}
                      >
                        {ep.episode_number}. {ep.name}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {ep.overview || "No description available."}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Player stage ─────────────────────────────────────────────────────────────

type PlayerPhase = "loading" | "ready" | "failed";

const subscribeToNothing = () => () => {};

function PlayerStage({
  id,
  type,
  season,
  episode,
  embedUrl,
  media,
}: WatchViewProps) {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isRetrying, startRetry] = useTransition();
  const [phase, setPhase] = useState<PlayerPhase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetState | null>(null);

  // Create the iframe only after hydration so React attaches onLoad first.
  const isMounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,  // client
    () => false  // server + hydration pass
  );

  // ── Continue Watching: resume and record progress ─────────────────────────

  // Read on the client at mount (and on retry), so every entry point resumes.
  const playerSrc = useMemo(() => {
    if (!embedUrl || !isMounted) return null;
    const startAt = resumePosition(getProgressEntries(), {
      id,
      type,
      season: season ?? null,
      episode: episode ?? null,
    });
    if (startAt === null) return embedUrl;
    const url = new URL(embedUrl);
    url.searchParams.set("startAt", String(startAt));
    return url.toString();
    // `attempt` re-reads progress when the player is retried.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedUrl, isMounted, id, type, season, episode, attempt]);

  const playback = useRef({ time: 0, duration: 0, lastSaved: 0, finished: false });

  const saveProgress = useCallback(
    (ended = false) => {
      const state = playback.current;
      if (!media || state.finished) return;
      if (ended) state.finished = true;
      state.lastSaved = state.time;
      updateProgressEntries((entries) =>
        recordProgress(
          entries,
          {
            id,
            type,
            title: media.title,
            backdropPath: media.backdropPath,
            season: season ?? null,
            episode: episode ?? null,
            position: ended ? state.duration : state.time,
            duration: state.duration,
            ended,
            seasons: media.seasons,
          },
          Date.now()
        )
      );
    },
    [id, type, season, episode, media]
  );

  // Flush when the tab hides or closes, and when leaving the player.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") saveProgress();
    };
    const onPageHide = () => saveProgress();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      saveProgress();
    };
  }, [saveProgress]);

  // ── Vidbolt postMessage listener ──────────────────────────────────────────

  const handleMessage = useCallback((event: MessageEvent) => {
    if (event.origin !== VIDBOLT_ORIGIN) return;
    const data = event.data as VbEvent;
    if (!data || typeof data !== "object") return;

    switch (data.type) {
      case "ready":
        // Stream manifest is ready — clear the loading spinner.
        setPhase("ready");
        break;

      case "timeupdate": {
        if (!isPlaybackSeconds(data.time)) break;
        const state = playback.current;
        state.time = data.time;
        if (Math.abs(state.time - state.lastSaved) >= SAVE_INTERVAL_SECONDS) {
          saveProgress();
        }
        break;
      }

      case "durationchange":
        if (isPlaybackSeconds(data.duration)) {
          playback.current.duration = data.duration;
        }
        break;

      case "pause":
        saveProgress();
        break;

      case "mobile-panel": {
        // User tapped Settings or CC on mobile — build tab groups and open sheet.
        const tabs: Record<string, VbMobilePanelOption[]> = {};
        for (const row of data.options) {
          const group = row.group || "Options";
          (tabs[group] ??= []).push(row);
        }
        const tabNames = Object.keys(tabs);
        const activeTab = tabs[data.initialGroup] ? data.initialGroup : tabNames[0];
        setMobileSheet({ tabs, tabNames, activeTab });
        break;
      }

      case "ended":
        saveProgress(true);
        break;

      default:
        break;
    }
  }, [saveProgress]);

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleMessage]);

  // ── Fallback timeout ──────────────────────────────────────────────────────
  // If `ready` never fires within LOAD_TIMEOUT_MS, the player is stuck.

  useEffect(() => {
    if (!embedUrl || !isMounted || phase !== "loading") return;
    const timer = setTimeout(() => setPhase("failed"), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [embedUrl, isMounted, phase, attempt]);

  // ── Send command to player ────────────────────────────────────────────────

  const sendCommand = useCallback(
    (type: string, params: Record<string, unknown> = {}) => {
      iframeRef.current?.contentWindow?.postMessage(
        { type, ...params },
        VIDBOLT_ORIGIN
      );
    },
    []
  );

  // ── Mobile sheet selection ────────────────────────────────────────────────

  const handleSheetSelect = useCallback(
    (row: VbMobilePanelOption) => {
      sendCommand("mobile-option", { option: row.option, value: row.value });
      setMobileSheet(null);
    },
    [sendCommand]
  );

  // ── Retry ─────────────────────────────────────────────────────────────────

  const handleRetry = () => {
    setPhase("loading");
    setAttempt((n) => n + 1);
    startRetry(() => router.refresh());
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (!embedUrl || phase === "failed") {
    return (
      <PlayerUnavailable
        id={id}
        type={type}
        season={season}
        episode={episode}
        media={media}
        onRetry={handleRetry}
        isRetrying={isRetrying}
      />
    );
  }

  return (
    <>
      {/* Loading spinner — hidden once Vidbolt fires `ready` */}
      {phase === "loading" && (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-sm text-muted-foreground"
        >
          <div className="h-10 w-10 rounded-full border-2 border-white/10 border-t-primary motion-safe:animate-spin" />
          Loading player…
        </div>
      )}

      {playerSrc && (
        <iframe
          key={attempt}
          ref={iframeRef}
          id="vidbolt-player"
          src={playerSrc}
          title={media ? `${media.title} player` : "Video player"}
          className="absolute inset-0 w-full h-full border-0"
          allowFullScreen
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      )}

      {/* Mobile settings bottom sheet */}
      {mobileSheet && (
        <MobileSheet
          sheet={mobileSheet}
          onSelect={handleSheetSelect}
          onClose={() => setMobileSheet(null)}
        />
      )}
    </>
  );
}
