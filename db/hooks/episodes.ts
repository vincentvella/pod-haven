import { episodes, podcasts } from "../schema";
import { db } from "../db";
import { and, asc, desc, eq, isNotNull, like } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { addDatabaseChangeListener } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";

type QueueRow = {
  episodes: {
    id: number;
    episodeId: string | null;
    title: string | null;
    description: string | null;
    link: string | null;
    created: number | null;
    progress: number | null;
    itunes_duration: string | null;
    enclosures: { length: string; type: string; url: string }[] | null;
  };
  podcasts: {
    id: number;
    artworkUrl600: string | null;
    artistName: string | null;
    collectionName: string | null;
    feedUrl: string | null;
  } | null;
};

export const queueQuery = (limit: number, order: "newest" | "oldest" = "newest") =>
  db
    .select({
      episodes: {
        id: episodes.id,
        episodeId: episodes.episodeId,
        title: episodes.title,
        description: episodes.description,
        link: episodes.link,
        created: episodes.created,
        progress: episodes.progress,
        itunes_duration: episodes.itunes_duration,
        enclosures: episodes.enclosures,
      },
      podcasts: {
        // Must come first: Drizzle reads a joined row as missing when its first column is null
        id: podcasts.id,
        artworkUrl600: podcasts.artworkUrl600,
        artistName: podcasts.artistName,
        collectionName: podcasts.collectionName,
        feedUrl: podcasts.feedUrl,
      },
    })
    .from(episodes)
    .orderBy(order === "oldest" ? asc(episodes.created) : desc(episodes.created))
    .leftJoin(podcasts, eq(episodes.podcastId, podcasts.id))
    .where(and(eq(episodes.listened, false), eq(episodes.dismissed, false)))
    .limit(limit);

export function useReverseChronologicalUnwatchedEpisodesWithPodcastInfo(
  limit = 25,
  order: "newest" | "oldest" = "newest",
) {
  const [data, setData] = useState<QueueRow[]>([]);
  const [error, setError] = useState<Error | undefined>();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    queueQuery(limit, order)
      .then((result) => {
        setData(result);
        setLoaded(true);
      })
      .catch((err) => {
        setError(err);
        setLoaded(true);
      });

    const listener = addDatabaseChangeListener(({ tableName }) => {
      if (tableName !== "episodes" && tableName !== "podcasts") return;
      setIsRefreshing(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        queueQuery(limit, order)
          .then((result) => {
            setData(result);
            setIsRefreshing(false);
            setLoaded(true);
          })
          .catch((err) => {
            setError(err);
            setIsRefreshing(false);
            setLoaded(true);
          });
      }, 100);
    });

    return () => {
      listener.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [limit, order]);

  return { data, error, isRefreshing, loaded };
}

export function useIsEpisodesUpdating() {
  const [isUpdating, setIsUpdating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const listener = addDatabaseChangeListener(({ tableName }) => {
      if (tableName !== "episodes") return;
      setIsUpdating(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setIsUpdating(false), 150);
    });

    return () => {
      listener.remove();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return isUpdating;
}

export const episodesQuery = (podcastId: number, limit: number, unheardOnly: boolean, search: string) =>
  db
    .select()
    .from(episodes)
    .orderBy(desc(episodes.created))
    .where(
      and(
        eq(episodes.podcastId, podcastId),
        unheardOnly ? eq(episodes.listened, false) : undefined,
        search ? like(episodes.title, `%${search}%`) : undefined,
      ),
    )
    .limit(limit);

export function useEpisodes(podcastId: number, limit: number, unheardOnly: boolean, search: string) {
  return useLiveQuery(episodesQuery(podcastId, limit, unheardOnly, search), [
    podcastId, limit, unheardOnly, search,
  ]);
}

export function useListenedEpisodes(limit = 50) {
  return useLiveQuery(
    db
      .select({
        episodes: {
          id: episodes.id,
          episodeId: episodes.episodeId,
          title: episodes.title,
          listenedAt: episodes.listenedAt,
          itunes_duration: episodes.itunes_duration,
          enclosures: episodes.enclosures,
          progress: episodes.progress,
        },
        podcasts: {
          id: podcasts.id, // first, as above
          collectionName: podcasts.collectionName,
          artworkUrl600: podcasts.artworkUrl600,
          feedUrl: podcasts.feedUrl,
        },
      })
      .from(episodes)
      .leftJoin(podcasts, eq(episodes.podcastId, podcasts.id))
      .where(isNotNull(episodes.listenedAt))
      .orderBy(desc(episodes.listenedAt))
      .limit(limit),
    [limit],
  );
}
