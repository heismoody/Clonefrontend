"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Film, Info, Play, Shuffle, Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { shuffleAction, type ShufflePick } from "@/app/actions/discover";
import type { DiscoverType } from "@/lib/discover/chips";

const RECENT_LIMIT = 30;

type ShuffleState =
  | { status: "loading"; pick: ShufflePick | null }
  | { status: "done"; pick: ShufflePick }
  | { status: "empty" }
  | { status: "error" };

const imageUrl = (size: string, path: string) =>
  `${process.env.NEXT_PUBLIC_TMDB_IMAGE_BASE_URL}/${size}${path}`;

export function ShuffleModal({
  open,
  onOpenChange,
  type,
  query,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: DiscoverType;
  /** Current filters, so the pick matches what the visitor is browsing. */
  query: string;
}) {
  const [state, setState] = useState<ShuffleState>({ status: "loading", pick: null });
  const recent = useRef<number[]>([]);
  const requestId = useRef(0);

  const shuffle = useCallback(async () => {
    const id = ++requestId.current;
    setState((s) => ({ status: "loading", pick: s.status === "done" ? s.pick : null }));
    try {
      const pick = await shuffleAction(type, query, recent.current);
      if (id !== requestId.current) return;
      if (!pick) {
        setState({ status: "empty" });
        return;
      }
      recent.current = [...recent.current, pick.id].slice(-RECENT_LIMIT);
      setState({ status: "done", pick });
    } catch {
      if (id === requestId.current) setState({ status: "error" });
    }
  }, [type, query]);

  useEffect(() => {
    // Each opening starts a fresh pick, matching the current filters.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) void shuffle();
  }, [open, shuffle]);

  const pick = state.status === "done" || state.status === "loading" ? state.pick : null;
  const loading = state.status === "loading";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden border-white/10 bg-neutral-950 p-0">
        <div className="relative aspect-video bg-neutral-900">
          {pick?.backdropPath ? (
            <img
              key={pick.id}
              src={imageUrl("w1280", pick.backdropPath)}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              {loading ? (
                <div className="h-10 w-10 rounded-full border-2 border-white/10 border-t-primary motion-safe:animate-spin" />
              ) : (
                <Film className="h-10 w-10 text-white/20" />
              )}
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/20 to-transparent" />
          <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur">
            <Shuffle className="h-3.5 w-3.5" /> Random pick
          </span>
        </div>

        <div className="space-y-4 px-6 pb-6 -mt-10 relative" aria-live="polite">
          {state.status === "empty" && (
            <Message
              title="Nothing matches these filters"
              text="Loosen a filter or two and shuffle again."
            />
          )}
          {state.status === "error" && (
            <Message title="Couldn't pick a title" text="Check your connection and try again." />
          )}
          {pick && (
            <div className={loading ? "opacity-50 transition-opacity" : "transition-opacity"}>
              <DialogTitle className="text-2xl font-bold leading-tight">{pick.title}</DialogTitle>
              <div className="mt-2 flex items-center gap-3 text-sm text-white/60">
                <span>{pick.type === "movie" ? "Movie" : "Series"}</span>
                {pick.year && <span>{pick.year}</span>}
                {pick.rating > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />
                    {pick.rating.toFixed(1)}
                  </span>
                )}
              </div>
              <DialogDescription className="mt-3 line-clamp-4 text-sm leading-relaxed text-white/70">
                {pick.overview || "No description available."}
              </DialogDescription>
            </div>
          )}
          {!pick && loading && (
            <>
              <DialogTitle className="sr-only">Picking a random title</DialogTitle>
              <div className="space-y-3 pt-2">
                <div className="h-7 w-2/3 rounded bg-white/10 motion-safe:animate-pulse" />
                <div className="h-4 w-1/3 rounded bg-white/10 motion-safe:animate-pulse" />
                <div className="h-16 rounded bg-white/5 motion-safe:animate-pulse" />
              </div>
            </>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            {pick && (
              <>
                <Link
                  href={
                    pick.type === "movie"
                      ? `/watch?id=${pick.id}&type=movie`
                      : `/watch?id=${pick.id}&type=tv&season=1&episode=1`
                  }
                  onClick={() => onOpenChange(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
                >
                  <Play className="h-4 w-4 fill-current" /> Watch now
                </Link>
                <Link
                  href={`/${pick.type === "movie" ? "movies" : "tv"}/${pick.id}`}
                  onClick={() => onOpenChange(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                >
                  <Info className="h-4 w-4" /> More info
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => void shuffle()}
              disabled={loading}
              className="ml-auto inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <Shuffle className="h-4 w-4" /> Shuffle again
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="pt-2">
      <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
      <DialogDescription className="mt-1 text-sm text-white/60">{text}</DialogDescription>
    </div>
  );
}
