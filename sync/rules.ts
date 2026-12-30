/** The same show by whichever address it was added: http or https, any case of the host, a slash at the end or not. */
export const feedKey = (url: string) =>
  url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^[^/?#]+/, (host) => host.toLowerCase()).replace(/\/$/, "");

/** Whether an episode belongs in the queue when nobody has said anything about it. */
export const isNew = (created: number | null, from: number | null) =>
  from !== null && created !== null && created >= from;

/** Where the queue of a show starts when all of it belongs there. */
export const queueStart = (episodes: { created?: number | null }[]) =>
  episodes.reduce((min, e) => Math.min(min, Math.max(0, e.created ?? min)), Date.now());

type Place = { position: number; at: number; seen: number };

// A device can save once more just after telling the others, which must not look like news to them
const SAME_MOMENT_MS = 5000;

/**
 * Where to carry on when several devices have a place in the same episode: the latest one, unless
 * another got further and the latest hadn't heard of it. Without that, a minute on an offline phone
 * would undo an hour on the tablet; with it, going back on purpose still counts.
 */
export function resumeFrom<T extends Place>(places: T[]): T {
  const latest = places.reduce((a, b) => (b.at > a.at ? b : a));
  const missed = places.filter((p) => p.position > latest.position && p.at > latest.seen + SAME_MOMENT_MS);
  return missed.reduce((a, b) => (b.position > a.position ? b : a), latest);
}
