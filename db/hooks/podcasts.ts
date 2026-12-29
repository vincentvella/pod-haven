import { useLiveQuery } from "@/db/hooks/useLiveQuery";
import { podcasts } from "../schema";
import { db } from "../db";

export function usePodcasts() {
  return useLiveQuery(db.select().from(podcasts));
}
