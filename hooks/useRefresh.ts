import { fetchNewPodcasts } from "@/api/podcasts";
import { usePodcasts } from "@/db/hooks/podcasts";
import { useState } from "react";

import { podcasts } from "@/db/schema";

export type Podcast = typeof podcasts.$inferSelect;
export type RefreshStatus = "discovering" | "discovered" | "saving" | "idle";

export function useRefresh() {
  const { data: savedPodcasts } = usePodcasts();
  const [status, setStatus] = useState<RefreshStatus>("idle");
  const [currentPodcast, setCurrentPodcast] = useState<Podcast | null>(null);
  const [totalRefreshingPodcasts, setTotalRefreshingPodcasts] = useState(0);
  const [currentPodcastIndex, setCurrentPodcastIndex] = useState(0);
  const [foundEpisodes, setFoundEpisodes] = useState(0);
  const [savingEpisodes, setSavingEpisodes] = useState(0);
  const [error, setError] = useState<Error | null>(null);

  const refresh = async (override?: Podcast[]) => {
    const podcasts = override ?? savedPodcasts;
    setError(null);
    await new Promise<void>((resolve) => requestIdleCallback(() => resolve()));
    try {
      await fetchNewPodcasts(
        podcasts,
        (podcast, position, total) => {
          setStatus("discovering");
          setCurrentPodcast(podcast);
          setTotalRefreshingPodcasts(total);
          setCurrentPodcastIndex(position);
        },
        (count) => {
          setStatus("discovered");
          setFoundEpisodes(count);
        },
        (count) => {
          setStatus("saving");
          setSavingEpisodes(count);
        },
      );
    } catch (e) {
      if (e instanceof Error) setError(e);
    } finally {
      setStatus("idle");
      setCurrentPodcast(null);
      setTotalRefreshingPodcasts(0);
      setCurrentPodcastIndex(0);
      setSavingEpisodes(0);
    }
  };

  return {
    refresh,
    status,
    currentPodcast,
    currentPodcastIndex,
    totalRefreshingPodcasts,
    foundEpisodes,
    savingEpisodes,
    error,
  };
}
