import * as FileSystem from "expo-file-system/legacy";
import { useCallback, useEffect, useRef, useState } from "react";

const PATH = FileSystem.documentDirectory + "podcast-speeds.json";

type SpeedMap = Record<string, number>; // feedUrl → speed

let cache: SpeedMap | null = null;
const listeners = new Set<(m: SpeedMap) => void>();

async function load(): Promise<SpeedMap> {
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

async function persist(map: SpeedMap) {
  cache = map;
  listeners.forEach((fn) => fn(map));
  await FileSystem.writeAsStringAsync(PATH, JSON.stringify(map)).catch(() => {});
}

export async function getPodcastSpeed(feedUrl: string, defaultSpeed: number): Promise<number> {
  const map = await load();
  return map[feedUrl] ?? defaultSpeed;
}

export function usePodcastSpeeds() {
  const [speeds, setSpeeds] = useState<SpeedMap>(cache ?? {});

  useEffect(() => {
    load().then(setSpeeds);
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
    await persist(map);
  }, []);

  return { speeds, setSpeed };
}
