import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

export const podcasts = sqliteTable("podcasts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // make columns for each field of the podcast object in the exact order as above
  wrapperType: text("wrapperType"),
  kind: text("kind"),
  collectionId: integer("collectionId"),
  trackId: integer("trackId"),
  artistName: text("artistName"),
  collectionName: text("collectionName"),
  trackName: text("trackName"),
  collectionCensoredName: text("collectionCensoredName"),
  trackCensoredName: text("trackCensoredName"),
  collectionViewUrl: text("collectionViewUrl"),
  feedUrl: text("feedUrl"),
  trackViewUrl: text("trackViewUrl"),
  artworkUrl30: text("artworkUrl30"),
  artworkUrl60: text("artworkUrl60"),
  artworkUrl100: text("artworkUrl100"),
  artworkUrl600: text("artworkUrl600"),
  collectionPrice: integer("collectionPrice"),
  trackPrice: integer("trackPrice"),
  collectionHdPrice: integer("collectionHdPrice"),
  releaseDate: text("releaseDate"),
  collectionExplicitness: text("collectionExplicitness"),
  trackExplicitness: text("trackExplicitness"),
  trackCount: integer("trackCount"),
  trackTimeMillis: integer("trackTimeMillis"),
  country: text("country"),
  currency: text("currency"),
  primaryGenreName: text("primaryGenreName"),
  contentAdvisoryRating: text("contentAdvisoryRating"),
  genreIds: text("genreIds", { mode: "json" }), // stringified array of genre ids
  genres: text("genres", { mode: "json" }), // stringified array of genre names
  folder: text("folder"),
}, (t) => [uniqueIndex("uq_podcasts_feedUrl").on(t.feedUrl)]);

export const bookmarks = sqliteTable("bookmarks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  episodeId: text("episodeId").notNull(),
  episodeDbId: integer("episodeDbId").references(() => episodes.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  label: text("label"),
  createdAt: integer("createdAt").notNull(),
  /** The same on every device. */
  syncId: text("syncId"),
}, (t) => [uniqueIndex("uq_bookmarks_syncId").on(t.syncId)]);

export const episodes = sqliteTable("episodes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  episodeId: text("episodeId"),
  title: text("title"),
  description: text("description"),
  link: text("link"),
  published: integer("published"),
  created: integer("created"),
  category: text("category", { mode: "json" }),
  content: text("content"),
  enclosures: text("enclosures", { mode: "json" }).$type<
    {
      length: string;
      type: string;
      url: string;
    }[]
  >(),
  content_encoded: text("content_encoded"),
  itunes_duration: text("itunes_duration"),
  itunes_episode_type: text("itunes_episode_type"),
  media: text("media", { mode: "json" }),
  podcastId: integer("podcastId").references(() => podcasts.id),
  listened: integer("listened", { mode: "boolean" }).default(false),
  dismissed: integer("dismissed", { mode: "boolean" }).default(false),
  progress: integer("progress").default(0),
  /** When `progress` last moved, on whichever device that was. */
  progressAt: integer("progressAt"),
  /** The newest place saved by another device that has been taken into account here. */
  progressSeen: integer("progressSeen"),
  listenedAt: integer("listenedAt"),
  chaptersUrl: text("chaptersUrl"),
  transcriptUrl: text("transcriptUrl"),
}, (t) => [
  index("idx_episodes_podcastId").on(t.podcastId),
  // Ids are only unique within a feed: two shows can both publish an "ep-5".
  uniqueIndex("uq_episodes_podcastId_episodeId").on(t.podcastId, t.episodeId),
  index("idx_episodes_listened_dismissed").on(t.listened, t.dismissed),
  index("idx_episodes_podcastId_created").on(t.podcastId, t.created),
]);
