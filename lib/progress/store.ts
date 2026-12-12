"use client";

import { useSyncExternalStore } from "react";
import { parseEntries, type ProgressEntry } from "./progress";

const STORAGE_KEY = "watchflicks:progress:v1";
const CHANGE_EVENT = "watchflicks:progress-change";
const EMPTY: ProgressEntry[] = [];

let cachedRaw: string | null | undefined;
let cachedEntries: ProgressEntry[] = EMPTY;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked (privacy settings, sandboxed frames).
    return null;
  }
}

/** Returns the same array until storage changes, as useSyncExternalStore requires. */
export function getProgressEntries(): ProgressEntry[] {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedEntries = parseEntries(raw);
  }
  return cachedEntries;
}

export function updateProgressEntries(
  update: (entries: ProgressEntry[]) => ProgressEntry[]
): void {
  const current = getProgressEntries();
  const next = update(current);
  if (next === current) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Quota exceeded or storage blocked: progress is a convenience, so skip.
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const getServerSnapshot = () => EMPTY;

/** Entries, most recent first. Empty during server render and hydration. */
export function useProgressEntries(): ProgressEntry[] {
  return useSyncExternalStore(subscribe, getProgressEntries, getServerSnapshot);
}
