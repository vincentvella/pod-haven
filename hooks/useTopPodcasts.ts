import { useState, useEffect } from "react";
import { Podcast } from "@/hooks/useRefresh";

type RssEntry = {
  id: { attributes: { "im:id": string } };
};

let cache: Podcast[] | null = null;

export function useTopPodcasts() {
  const [podcasts, setPodcasts] = useState<Podcast[]>(cache ?? []);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
    if (cache !== null) return;
    (async () => {
      try {
        const rssRes = await fetch(
          "https://itunes.apple.com/us/rss/toppodcasts/limit=25/json"
        );
        const rssData = await rssRes.json();
        const ids = (rssData.feed.entry as RssEntry[])
          .map((e) => e.id.attributes["im:id"])
          .join(",");
        const lookupRes = await fetch(
          `https://itunes.apple.com/lookup?id=${ids}&entity=podcast`
        );
        const lookupData = await lookupRes.json();
        const results = (lookupData.results as Podcast[]).filter(
          (p) => p.feedUrl
        );
        cache = results;
        setPodcasts(results);
      } catch {
        // silently fail — search still works without top podcasts
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return { podcasts, loading };
}
