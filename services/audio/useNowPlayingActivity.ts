import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import TrackPlayer, {
  useActiveTrack,
  useIsPlaying,
} from "react-native-track-player";
import { cacheArtworkForGroup } from "./groupArtwork";
import { addUserInteractionListener } from "expo-widgets";

type Activity = { update: (props: unknown) => Promise<void>; end: (policy?: unknown) => Promise<void> };
type Factory = { start: (props: unknown) => Activity; getInstances: () => Activity[] };

export function useNowPlayingActivity() {
  const track = useActiveTrack();
  const { playing } = useIsPlaying();
  const factoryRef = useRef<Factory | null>(null);
  const activityRef = useRef<Activity | null>(null);
  const loadedRef = useRef(false);
  const cachedArtworkUrl = useRef<string | null>(null);
  const cachedArtworkPath = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "ios" || loadedRef.current) return;
    loadedRef.current = true;
    import("@/widgets/NowPlayingActivity")
      .then((mod) => {
        factoryRef.current = mod.default as unknown as Factory;
        const existing = factoryRef.current.getInstances();
        if (existing.length) activityRef.current = existing[0];
      })
      .catch((err) => console.warn("[NowPlayingActivity] load failed:", err));
  }, []);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const sub = addUserInteractionListener(async (event) => {
      switch (event.target) {
        case "playPause": {
          const state = await TrackPlayer.getPlaybackState();
          if (state.state === "playing") {
            await TrackPlayer.pause();
          } else {
            await TrackPlayer.play();
          }
          break;
        }
        case "skipBack":
          await TrackPlayer.seekBy(-15);
          break;
        case "skipForward":
          await TrackPlayer.seekBy(30);
          break;
        case "nextTrack":
          try {
            await TrackPlayer.skipToNext();
          } catch {}
          break;
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== "ios" || !factoryRef.current) return;

    if (!track) {
      if (activityRef.current) {
        activityRef.current.end("immediate").catch(() => {});
        activityRef.current = null;
      }
      return;
    }

    const artworkUrl = typeof track.artwork === "string" ? track.artwork : undefined;

    const push = (artworkPath: string | null) => {
      const props = {
        title: track.title ?? "Episode",
        podcast: track.artist ?? "PodHaven",
        isPlaying: !!playing,
        artworkPath: artworkPath ?? undefined,
      };

      if (activityRef.current) {
        activityRef.current.update(props).catch(() => {});
      } else {
        try {
          activityRef.current = factoryRef.current!.start(props);
        } catch (err) {
          console.warn("[NowPlayingActivity] start failed:", err);
        }
      }
    };

    if (artworkUrl && artworkUrl !== cachedArtworkUrl.current) {
      cachedArtworkUrl.current = artworkUrl;
      cacheArtworkForGroup(artworkUrl).then((path) => {
        cachedArtworkPath.current = path;
        push(path);
      });
    } else {
      push(cachedArtworkPath.current);
    }
  }, [track?.id, track?.title, track?.artist, track?.artwork, playing]);
}
