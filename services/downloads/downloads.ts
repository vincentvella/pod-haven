import { useSyncExternalStore } from "react";
import { File, Paths } from "expo-file-system";
import { createDownloadResumable } from "expo-file-system/legacy";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { analytics } from "@/services/analytics/analytics";
import { getFileExtension } from "@/services/fs/getFileExtension";

export type DownloadState =
  | { status: "none" | "done" | "failed" }
  | { status: "downloading"; progress: number };

const STALLED_AFTER_MS = 60_000;
const CHECK_EVERY_MS = 5_000;

const NONE: DownloadState = { status: "none" };
const DONE: DownloadState = { status: "done" };
const FAILED: DownloadState = { status: "failed" };

const states = new Map<number, DownloadState>();
const listeners = new Set<() => void>();

function setState(id: number, state: DownloadState) {
  states.set(id, state);
  listeners.forEach((fn) => fn());
}

export function downloadedFile(id: number, url: string) {
  return new File(Paths.document, `${id}.${getFileExtension(url)}`);
}

function getState(id: number, url: string): DownloadState {
  let state = states.get(id);
  if (!state) {
    state = downloadedFile(id, url).exists ? DONE : NONE;
    states.set(id, state);
  }
  return state;
}

export function useDownload(id: number, url: string) {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => getState(id, url),
  );
}

export async function startDownload(id: number, url: string) {
  if (getState(id, url).status === "downloading") return;
  setState(id, { status: "downloading", progress: 0 });

  // Only a complete download ever gets the name the player looks for
  const partial = new File(Paths.cache, `${id}.part`);
  let lastProgressAt = Date.now();
  let lastCheckAt = Date.now();
  let furthest = 0;
  const task = createDownloadResumable(url, partial.uri, {}, (p) => {
    // Each retry starts again from zero, so only new ground counts
    if (p.totalBytesWritten > furthest) {
      furthest = p.totalBytesWritten;
      lastProgressAt = Date.now();
    }
    const progress = p.totalBytesExpectedToWrite > 0 ? p.totalBytesWritten / p.totalBytesExpectedToWrite : 0;
    const shown = states.get(id);
    if (shown?.status === "downloading" && progress - shown.progress >= 0.02) {
      setState(id, { status: "downloading", progress });
    }
  });
  // iOS keeps retrying a dropped transfer for days without reporting an error
  const watchdog = setInterval(() => {
    const now = Date.now();
    // A late check means the app was suspended, not that the download stalled
    if (now - lastCheckAt > CHECK_EVERY_MS * 3) lastProgressAt = now;
    lastCheckAt = now;
    if (now - lastProgressAt > STALLED_AFTER_MS) task.cancelAsync().catch(() => {});
  }, CHECK_EVERY_MS);

  try {
    const result = await task.downloadAsync();
    if (!result || result.status < 200 || result.status > 299) {
      throw new Error(result ? `HTTP ${result.status}` : "stalled");
    }
    const file = downloadedFile(id, url);
    if (file.exists) file.delete();
    partial.move(file);
    setState(id, DONE);
    analytics?.capture("episode downloaded", { result: "ok" });
  } catch (e) {
    console.warn(`[download] ${url}: ${e}`);
    if (partial.exists) partial.delete();
    setState(id, FAILED);
    analytics?.capture("episode downloaded", { result: "failed" });
  } finally {
    clearInterval(watchdog);
  }
}

export function removeDownload(id: number, url: string) {
  const file = downloadedFile(id, url);
  if (file.exists) file.delete();
  setState(id, NONE);
}

// Early versions saved a host's error page as if it were the episode
const TOO_SMALL_FOR_AUDIO = 10_000;

/** Deletes downloads that aren't audio, or whose episode is no longer in the library. */
export function sweepDownloads() {
  try {
    const known = new Set(db.select({ id: episodes.id }).from(episodes).all().map((e) => e.id));
    for (const entry of Paths.document.list()) {
      const id = entry.name.match(/^(\d+)\.[a-z0-9]{2,4}$/i)?.[1];
      if (!id || !(entry instanceof File)) continue;
      if (!known.has(Number(id)) || entry.size < TOO_SMALL_FOR_AUDIO) entry.delete();
    }
  } catch (e) {
    console.warn("[downloads] sweep failed", e);
  }
}
