import { useLiveQuery } from "@/db/hooks/useLiveQuery";
import { db } from "@/db/db";
import { episodes, podcasts } from "@/db/schema";
import { and, eq, isNotNull } from "drizzle-orm";
import { convertItunesDuraitonToSeconds } from "@/services/audio/convertEpisodesToTracks";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function useListeningStats() {
  const weekAgo = Date.now() - WEEK_MS;

  const { data: allListened } = useLiveQuery(
    db
      .select({
        itunes_duration: episodes.itunes_duration,
        listenedAt: episodes.listenedAt,
        podcastId: episodes.podcastId,
      })
      .from(episodes)
      // Without a time, it was heard before the show was followed here
      .where(and(eq(episodes.listened, true), isNotNull(episodes.listenedAt))),
  );

  const { data: podcastList } = useLiveQuery(
    db.select({ id: podcasts.id, collectionName: podcasts.collectionName }).from(podcasts),
  );

  const totalEpisodes = allListened.length;
  const thisWeek = allListened.filter((e) => (e.listenedAt ?? 0) >= weekAgo);

  const totalSeconds = allListened.reduce(
    (sum, e) => sum + convertItunesDuraitonToSeconds(e.itunes_duration ?? "0"),
    0,
  );
  const weekSeconds = thisWeek.reduce(
    (sum, e) => sum + convertItunesDuraitonToSeconds(e.itunes_duration ?? "0"),
    0,
  );

  // Most listened podcast
  const countByPodcast = allListened.reduce<Record<number, number>>((acc, e) => {
    if (e.podcastId) acc[e.podcastId] = (acc[e.podcastId] ?? 0) + 1;
    return acc;
  }, {});
  const topId = Object.entries(countByPodcast).sort((a, b) => b[1] - a[1])[0]?.[0];
  const topPodcast = topId
    ? podcastList.find((p) => p.id === Number(topId))?.collectionName ?? null
    : null;

  return {
    totalEpisodes,
    weekEpisodes: thisWeek.length,
    totalSeconds,
    weekSeconds,
    topPodcast,
  };
}
