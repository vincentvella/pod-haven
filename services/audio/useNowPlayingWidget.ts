import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import {
  useActiveTrack,
  useIsPlaying,
} from "react-native-track-player";
import { cacheArtworkForGroup } from "./groupArtwork";

type Widget = { updateSnapshot: (props: unknown) => void };

export function useNowPlayingWidget() {
  const track = useActiveTrack();
  const { playing } = useIsPlaying();
  const widgetRef = useRef<Widget | null>(null);
  const loadedRef = useRef(false);
  const cachedArtworkUrl = useRef<string | null>(null);
  const cachedArtworkPath = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "ios" || loadedRef.current) return;
    loadedRef.current = true;
    import("@/widgets/NowPlayingWidget")
      .then((mod) => {
        widgetRef.current = mod.default as unknown as Widget;
      })
      .catch((err) => console.warn("[NowPlayingWidget] load failed:", err));
  }, []);

  useEffect(() => {
    if (Platform.OS !== "ios" || !widgetRef.current) return;

    const artworkUrl = typeof track?.artwork === "string" ? track.artwork : undefined;

    const push = (artworkPath: string | null) => {
      widgetRef.current?.updateSnapshot({
        title: track?.title ?? "Nothing playing",
        podcast: track?.artist ?? "Podpocket",
        isPlaying: !!playing,
        artworkPath: artworkPath ?? undefined,
      });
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
