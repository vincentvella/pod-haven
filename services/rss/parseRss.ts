import { decodeEntities, parseAttributes } from "./xml";

export interface RssItem {
  id: string | null;
  title: string | null;
  description: string | null;
  content_encoded: string | null;
  link: string | null;
  published: number | null;
  created: number | null;
  category: string | null;
  enclosures: { url: string; length: string; type: string }[] | null;
  itunes_duration: string | null;
  itunes_episode_type: string | null;
  chaptersUrl: string | null;
  transcriptUrl: string | null;
}

export type RssChannel = {
  title: string | null;
  author: string | null;
  artworkUrl: string | null;
};

const FETCH_TIMEOUT_MS = 20_000;

/** Raw text of a tag. HTML inside CDATA is already literal; elsewhere it is escaped once. */
function getTag(xml: string, tag: string): { value: string; cdata: boolean } | null {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  const v = m?.[1].trim();
  if (!v) return null;
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  const value = cdata ? cdata[1].trim() : v;
  return value ? { value, cdata: !!cdata } : null;
}

// Publishers often escape inside CDATA too, so plain text is always decoded.
function getText(xml: string, tag: string): string | null {
  const t = getTag(xml, tag);
  return t && decodeEntities(t.value);
}

function getHtml(xml: string, tag: string): string | null {
  const t = getTag(xml, tag);
  return t && (t.cdata ? t.value : decodeEntities(t.value));
}

function parseDate(s: string | null): number | null {
  const time = s ? new Date(s).getTime() : NaN;
  return isNaN(time) ? null : time;
}

function tagAttributes(xml: string, tag: string): Record<string, string>[] {
  const re = new RegExp(`<${tag}\\s(?:[^>"']|"[^"]*"|'[^']*')*>`, "gi");
  return (xml.match(re) ?? []).map(parseAttributes);
}

function parseEnclosures(itemXml: string): RssItem["enclosures"] {
  const found = tagAttributes(itemXml, "enclosure")
    .filter((a) => a.url)
    .map((a) => ({ url: a.url, length: a.length ?? "", type: a.type ?? "" }));
  return found.length ? found : null;
}

// Prefer JSON/SRT/VTT/plain; return the first viable transcript URL.
function parseTranscriptUrl(itemXml: string): string | null {
  const preferred = ["application/json", "application/srt", "text/vtt", "text/plain", "text/html"];
  const found = tagAttributes(itemXml, "podcast:transcript").filter((a) => a.url);
  for (const type of preferred) {
    const hit = found.find((a) => a.type?.toLowerCase() === type);
    if (hit) return hit.url;
  }
  return found[0]?.url ?? null;
}

/**
 * The episode's id within its feed: its guid, or its audio address without one.
 * Kept exactly as written in the feed, because saved episodes are matched on it.
 */
export function parseItemId(itemXml: string): string | null {
  return (
    getTag(itemXml, "guid")?.value ??
    itemXml.match(/<enclosure\s[^>]*?url\s*=\s*["']([^"']+)["']/i)?.[1] ??
    null
  );
}

export function parseItem(itemXml: string): RssItem {
  const created = parseDate(getText(itemXml, "pubDate"));
  return {
    id: parseItemId(itemXml),
    title: getText(itemXml, "title"),
    description: getHtml(itemXml, "description"),
    content_encoded: getHtml(itemXml, "content:encoded"),
    link: getText(itemXml, "link"),
    published: created,
    created,
    category: getText(itemXml, "category"),
    enclosures: parseEnclosures(itemXml),
    itunes_duration: getText(itemXml, "itunes:duration"),
    itunes_episode_type: getText(itemXml, "itunes:episodeType"),
    chaptersUrl: tagAttributes(itemXml, "podcast:chapters")[0]?.url ?? null,
    transcriptUrl: parseTranscriptUrl(itemXml),
  };
}

export function parseChannel(xml: string): RssChannel {
  const firstItem = xml.search(/<item[\s>]/);
  const head = firstItem === -1 ? xml : xml.slice(0, firstItem);
  const image = head.match(/<image[\s>][\s\S]*?<\/image>/i)?.[0] ?? "";
  return {
    title: getText(head.replace(image, ""), "title"),
    author: getText(head, "itunes:author"),
    artworkUrl: tagAttributes(head, "itunes:image")[0]?.href ?? getText(image, "url"),
  };
}

export function* splitItems(xml: string): Generator<string> {
  const open = /<item[\s>]/g;
  let m: RegExpExecArray | null;
  while ((m = open.exec(xml))) {
    const end = xml.indexOf("</item>", m.index);
    if (end === -1) return;
    yield xml.slice(m.index, end + 7);
    open.lastIndex = end + 7;
  }
}

export async function fetchFeed(feedUrl: string): Promise<string> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(feedUrl, { signal: abort.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching feed`);
    const xml = await response.text();
    if (!/<channel[\s>]/i.test(xml)) throw new Error("Not a podcast feed");
    return xml;
  } finally {
    clearTimeout(timer);
  }
}
