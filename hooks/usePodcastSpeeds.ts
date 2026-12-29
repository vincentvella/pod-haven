import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useState } from "react";
import { record } from "@/sync/account";
import { feedKey } from "@/sync/rules";

const PATH = FileSystem.documentDirectory + "podcast-speeds.json";

type SpeedMap = Record<string, number>; // feedUrl → speed

let cache: SpeedMap | null = null;
const listeners = new Set<(m: SpeedMap) => void>();

export async function getPodcastSpeeds(): Promise<SpeedMap> {
  if (cache) return cache;
  try {
    const info = await FileSystem.getInfoAsync(PATH);
    if (info.exists) {
      cache = JSON.parse(await FileSystem.readAsStringAsync(PATH)) as SpeedMap;
      return cache;
    }
  } catch {}
  cache = {};
  return cache;
}

/** Saves without telling the other devices. */
export async function savePodcastSpeeds(map: SpeedMap) {
  cache = map;
  listeners.forEach((fn) => fn(map));
  await FileSystem.writeAsStringAsync(PATH, JSON.stringify(map)).catch(() => {});
}

export async function getPodcastSpeed(feedUrl: string, defaultSpeed: number): Promise<number> {
  const map = await getPodcastSpeeds();
  return map[feedUrl] ?? defaultSpeed;
}

export function usePodcastSpeeds() {
  const [speeds, setSpeeds] = useState<SpeedMap>(cache ?? {});

  useEffect(() => {
    getPodcastSpeeds().then(setSpeeds);
    listeners.add(setSpeeds);
    return () => { listeners.delete(setSpeeds); };
  }, []);

  const setSpeed = useCallback(async (feedUrl: string, speed: number | null) => {
    const map = { ...(cache ?? {}) };
    if (speed === null) {
      delete map[feedUrl];
    } else {
      map[feedUrl] = speed;
    }
    setSpeeds(map);
    record({ type: "speed", feed: feedKey(feedUrl), speed });
    await savePodcastSpeeds(map);
  }, []);

  return { speeds, setSpeed };
}
