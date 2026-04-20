import * as FileSystem from "expo-file-system/legacy";
import { useState, useEffect, useCallback } from "react";

const PATH = FileSystem.documentDirectory + "recent-searches.json";
const MAX = 8;

export function useRecentSearches() {
  const [searches, setSearches] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const info = await FileSystem.getInfoAsync(PATH);
        if (info.exists) {
          const raw = await FileSystem.readAsStringAsync(PATH);
          setSearches(JSON.parse(raw) as string[]);
        }
      } catch {}
    })();
  }, []);

  const persist = (updated: string[]) => {
    FileSystem.writeAsStringAsync(PATH, JSON.stringify(updated)).catch(
      () => {}
    );
  };

  const addSearch = useCallback((term: string) => {
    setSearches((prev) => {
      const updated = [term, ...prev.filter((s) => s !== term)].slice(0, MAX);
      persist(updated);
      return updated;
    });
  }, []);

  const removeSearch = useCallback((term: string) => {
    setSearches((prev) => {
      const updated = prev.filter((s) => s !== term);
      persist(updated);
      return updated;
    });
  }, []);

  return { searches, addSearch, removeSearch };
}
