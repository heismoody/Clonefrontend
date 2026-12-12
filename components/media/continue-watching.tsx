"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Film, Pencil, Play, X } from "lucide-react";
import {
  episodeLabel,
  progressPercent,
  remainingLabel,
  removeEntry,
  watchHref,
  type ProgressEntry,
} from "@/lib/progress/progress";
import {
  updateProgressEntries,
  useProgressEntries,
} from "@/lib/progress/store";

const backdropUrl = (path: string | null) =>
  path ? `${process.env.NEXT_PUBLIC_TMDB_IMAGE_BASE_URL}/w780${path}` : null;

export function ContinueWatching() {
  const entries = useProgressEntries();
  const [editing, setEditing] = useState(false);

  if (entries.length === 0) return null;

  const remove = (entry: ProgressEntry) =>
    updateProgressEntries((current) =>
      removeEntry(current, entry.type, entry.id)
    );

  return (
    <section aria-labelledby="continue-watching-heading">
      <div className="flex items-center justify-between mb-5">
        <h2 id="continue-watching-heading" className="text-2xl font-bold">
          Continue Watching
        </h2>
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          aria-pressed={editing}
          aria-label={editing ? "Done editing" : "Edit Continue Watching"}
          className={`flex items-center gap-1.5 h-9 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
            editing
              ? "px-4 bg-white text-black hover:bg-white/90"
              : "w-9 justify-center text-white/60 hover:text-white hover:bg-white/10"
          }`}
        >
          {editing ? (
            <>
              <Check className="h-4 w-4" /> Done
            </>
          ) : (
            <Pencil className="h-4 w-4" />
          )}
        </button>
      </div>

      <ul className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 -mx-4 px-4 pb-2 scrollbar-hide">
        {entries.map((entry) => (
          <ContinueCard
            key={`${entry.type}:${entry.id}`}
            entry={entry}
            editing={editing}
            onRemove={() => remove(entry)}
          />
        ))}
      </ul>
    </section>
  );
}

function ContinueCard({
  entry,
  editing,
  onRemove,
}: {
  entry: ProgressEntry;
  editing: boolean;
  onRemove: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const src = backdropUrl(entry.backdropPath);
  const episode = episodeLabel(entry);
  const percent = progressPercent(entry);
  const meta = [episode, remainingLabel(entry)].filter(Boolean).join(" · ");

  return (
    <li className="relative shrink-0 w-64 sm:w-72 lg:w-[19rem] snap-start">
      <Link
        href={watchHref(entry)}
        aria-label={`Resume ${entry.title}${episode ? `, ${episode}` : ""}, ${remainingLabel(entry)}`}
        className="group block rounded-xl focus-visible:outline-none"
      >
        <div className="relative aspect-video overflow-hidden rounded-xl bg-secondary ring-1 ring-white/[0.06] transition-shadow group-hover:ring-white/20 group-focus-visible:ring-2 group-focus-visible:ring-white">
          {src && !imageFailed ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-800 to-neutral-950 px-6 text-center">
              <Film className="h-6 w-6 text-white/25" />
              <span className="text-sm font-semibold text-white/60 line-clamp-2">
                {entry.title}
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          {!editing && (
            <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/55 backdrop-blur-md ring-1 ring-white/25">
                <Play className="h-5 w-5 translate-x-px fill-white text-white" />
              </span>
            </div>
          )}

          {percent > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
              <div
                className="h-full bg-primary"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
        </div>

        <p className="mt-3 text-sm font-semibold text-white truncate">
          {entry.title}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{meta}</p>
      </Link>

      {editing && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${entry.title} from Continue Watching`}
          className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
