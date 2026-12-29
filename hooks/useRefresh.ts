import { Podcast, refreshPodcasts } from "@/api/podcasts";
import { db } from "@/db/db";
import { podcasts } from "@/db/schema";
import { useSyncExternalStore } from "react";

export type { Podcast };

type State = { refreshing: boolean; failed: Podcast[] };

let state: State = { refreshing: false, failed: [] };
let running: Promise<Podcast[]> | null = null;
let finishedAt = 0;
const listeners = new Set<() => void>();

function setState(next: State) {
  state = next;
  listeners.forEach((fn) => fn());
}

async function refreshAll(): Promise<Podcast[]> {
  setState({ ...state, refreshing: true });
  let failed: Podcast[] = [];
  try {
    failed = await refreshPodcasts(await db.select().from(podcasts));
    return failed;
  } finally {
    running = null;
    finishedAt = Date.now();
    setState({ refreshing: false, failed });
  }
}

/** Refreshes the given podcasts, or the whole library. Returns the ones that couldn't be reached. */
export function refresh(only?: Podcast[]): Promise<Podcast[]> {
  if (only) return refreshPodcasts(only);
  return (running ??= refreshAll());
}

const STALE_AFTER_MS = 15 * 60 * 1000;

export function refreshIfStale() {
  if (Date.now() - finishedAt > STALE_AFTER_MS) refresh().catch(() => {});
}

export function useRefresh() {
  const current = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
  return { ...current, refresh };
}
