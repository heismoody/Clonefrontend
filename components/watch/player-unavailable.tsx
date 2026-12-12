"use client";

import Link from "next/link";
import { ArrowLeft, Download, Film, RotateCw } from "lucide-react";
import { TrailerModal } from "@/components/media/trailer-modal";
import { DownloadModal } from "@/components/media/download-modal";
import type { MediaType } from "@/lib/player/provider";
import type { SeasonInfo } from "@/lib/progress/progress";

export interface MediaSummary {
  title: string;
  backdropPath: string | null;
  imdbId: string | null;
  /** TV only: lets finished episodes advance to the next one. */
  seasons?: SeasonInfo[];
}

interface PlayerUnavailableProps {
  id: number;
  type: MediaType;
  season?: number;
  episode?: number;
  media: MediaSummary | null;
  onRetry: () => void;
  isRetrying?: boolean;
}

const secondaryAction =
  "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white/10 px-5 font-semibold text-white backdrop-blur-md transition-smooth hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

export function PlayerUnavailable({
  id,
  type,
  season,
  episode,
  media,
  onRetry,
  isRetrying = false,
}: PlayerUnavailableProps) {
  const title = media?.title;
  const backdropUrl = media?.backdropPath
    ? `${process.env.NEXT_PUBLIC_TMDB_IMAGE_BASE_URL}/w1280${media.backdropPath}`
    : null;
  const detailsHref = type === "movie" ? `/movies/${id}` : `/tv/${id}`;
  const episodeLabel =
    type === "tv" && season !== undefined && episode !== undefined
      ? `Season ${season}, Episode ${episode}`
      : null;

  return (
    <section
      aria-labelledby="player-unavailable-title"
      className="absolute inset-0 overflow-hidden bg-background"
    >
      {/* The title's own still, drained of colour: the screen has stopped. */}
      {backdropUrl && (
        <img
          src={backdropUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-60 grayscale"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent"
      />

      <div className="relative z-10 flex h-full overflow-y-auto">
        <div
          role="status"
          className="mt-auto w-full max-w-2xl px-6 pb-8 pt-16 animate-fade-in sm:px-10 sm:pb-12 lg:px-14 lg:pb-16"
        >
          <p className="flex items-center gap-2.5 text-sm font-medium text-white/70">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
            </span>
            Player offline
          </p>

          <h1
            id="player-unavailable-title"
            className="mt-4 text-balance text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl"
          >
            {title ? `Oops! ${title} can't play right now.` : "Oops! This title can't play right now."}
          </h1>

          {episodeLabel && (
            <p className="mt-2 text-base font-medium text-white/80">
              {episodeLabel}
            </p>
          )}

          <p className="mt-4 max-w-[58ch] text-base leading-relaxed text-white/70 sm:text-lg">
            Sorry about that. Our player is having trouble and we&apos;re
            working on getting it back quickly. Try again in a few minutes, or
            watch the trailer while you wait.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRetry}
              disabled={isRetrying}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground transition-smooth hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:pointer-events-none disabled:opacity-60"
            >
              <RotateCw
                className={`h-4 w-4 ${isRetrying ? "motion-safe:animate-spin" : ""}`}
                aria-hidden="true"
              />
              {isRetrying ? "Trying again…" : "Try again"}
            </button>

            <TrailerModal
              id={id}
              type={type}
              trigger={
                <button type="button" className={secondaryAction}>
                  <Film className="h-4 w-4" aria-hidden="true" />
                  Watch trailer
                </button>
              }
            />

            {media?.imdbId && (
              <DownloadModal
                imdbId={media.imdbId}
                title={media.title}
                type={type}
                trigger={
                  <button type="button" className={secondaryAction}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download
                  </button>
                }
              />
            )}
          </div>

          <Link
            href={detailsHref}
            className="mt-6 inline-flex items-center gap-2 rounded text-sm font-medium text-white/60 transition-smooth hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {title ? `Back to ${title}` : "Back to details"}
          </Link>
        </div>
      </div>
    </section>
  );
}
