import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useState } from "react";

const PATH = FileSystem.documentDirectory + "podcast-notifications.json";

// feedUrl → true means notifications are enabled (default), false = opted out
type NotifMap = Record<string, boolean>;

let cache: NotifMap | null = null;
const listeners = new Set<(m: NotifMap) => void>();

async function load(): Promise<NotifMap> {
  if (cache) return cache;
  try {
    const info = await FileSystem.getInfoAsync(PATH);
    if (info.exists) {
      cache = JSON.parse(await FileSystem.readAsStringAsync(PATH)) as NotifMap;
      return cache;
    }
  } catch {}
  cache = {};
  return cache;
}

async function persist(map: NotifMap) {
  cache = map;
  listeners.forEach((fn) => fn(map));
  await FileSystem.writeAsStringAsync(PATH, JSON.stringify(map)).catch(() => {});
}

export async function isPodcastNotificationsEnabled(feedUrl: string): Promise<boolean> {
  const map = await load();
  return map[feedUrl] !== false; // default enabled
}

export function usePodcastNotifications(feedUrl: string) {
  const [map, setMap] = useState<NotifMap>(cache ?? {});

  useEffect(() => {
    load().then(setMap);
    listeners.add(setMap);
    return () => { listeners.delete(setMap); };
  }, []);

  const enabled = map[feedUrl] !== false;

  const toggle = useCallback(async () => {
    const next = { ...(cache ?? {}), [feedUrl]: enabled ? false : true };
    setMap(next);
    await persist(next);
  }, [feedUrl, enabled]);

  return { enabled, toggle };
}
