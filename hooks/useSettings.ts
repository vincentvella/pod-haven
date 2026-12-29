import * as FileSystem from "expo-file-system/legacy";
import { useState, useEffect, useCallback } from "react";
import { record } from "@/sync/account";

const PATH = FileSystem.documentDirectory + "settings.json";

export type AppSettings = {
  playbackSpeed: number;
  skipInterval: number;
  autoAdvance: boolean;
  queueOrder: "newest" | "oldest";
};

export const DEFAULTS: AppSettings = {
  playbackSpeed: 1,
  skipInterval: 15,
  autoAdvance: true,
  queueOrder: "newest",
};

export const SPEED_STEPS = [0.75, 1, 1.25, 1.5, 1.75, 2];
export const SKIP_INTERVAL_STEPS = [10, 15, 30, 45];

let cache: AppSettings | null = null;
const listeners = new Set<(s: AppSettings) => void>();

export async function getSettings(): Promise<AppSettings> {
  if (cache) return cache;
  try {
    const info = await FileSystem.getInfoAsync(PATH);
    if (info.exists) {
      const raw = await FileSystem.readAsStringAsync(PATH);
      cache = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AppSettings>) };
      return cache;
    }
  } catch {}
  cache = { ...DEFAULTS };
  return cache;
}

/** Saves without telling the other devices. */
export async function saveSettings(settings: AppSettings) {
  cache = settings;
  listeners.forEach((fn) => fn(settings));
  await FileSystem.writeAsStringAsync(PATH, JSON.stringify(settings)).catch(() => {});
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(cache ?? DEFAULTS);

  useEffect(() => {
    getSettings().then(setSettings);
    listeners.add(setSettings);
    return () => { listeners.delete(setSettings); };
  }, []);

  const update = useCallback(async (patch: Partial<AppSettings>) => {
    const next = { ...(cache ?? DEFAULTS), ...patch };
    setSettings(next);
    record(...Object.entries(patch).map(([name, value]) => ({ type: "setting" as const, name, value })));
    await saveSettings(next);
  }, []);

  return { settings, update };
}
