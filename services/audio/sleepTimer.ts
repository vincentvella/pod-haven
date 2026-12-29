import { useSyncExternalStore } from "react";
import TrackPlayer from "react-native-track-player";

export type SleepTimer =
  | { mode: "off" }
  | { mode: "timer"; endsAt: number; minutes: number }
  | { mode: "endOfEpisode" };

// Kept outside the player screen, so closing it doesn't stop the timer
let timer: SleepTimer = { mode: "off" };
let interval: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

export function setSleepTimer(next: SleepTimer) {
  timer = next;
  if (interval) clearInterval(interval);
  interval = null;
  if (next.mode === "timer") {
    interval = setInterval(() => {
      if (Date.now() < next.endsAt) return;
      setSleepTimer({ mode: "off" });
      TrackPlayer.pause();
    }, 1000);
  }
  listeners.forEach((fn) => fn());
}

export function sleepIn(minutes: number) {
  setSleepTimer({ mode: "timer", minutes, endsAt: Date.now() + minutes * 60_000 });
}

/** Called when an episode ends. Returns whether playback should stop there. */
export function sleepsAtEnd(): boolean {
  if (timer.mode !== "endOfEpisode") return false;
  setSleepTimer({ mode: "off" });
  return true;
}

export function useSleepTimer() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => timer,
  );
}
