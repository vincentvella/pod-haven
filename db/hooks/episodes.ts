import { episodes, podcasts } from "../schema";
import { db } from "../db";
import { and, asc, desc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

export function useReverseChronologicalUnwatchedEpisodesWithPodcastInfo(
  limit = 100,
) {
  return useLiveQuery(
    db
      .select()
      .from(episodes)
      .orderBy(asc(episodes.created))
      .leftJoin(podcasts, eq(episodes.podcastId, podcasts.id))
      .where(and(eq(episodes.listened, false), eq(episodes.dismissed, false)))
      .limit(limit),
  );
}

export function useEpisodes(podcastId: number, limit = 50) {
  return useLiveQuery(
    db
      .select()
      .from(episodes)
      .orderBy(desc(episodes.created))
      .where(eq(episodes.podcastId, podcastId))
      .limit(limit),
  );
}
