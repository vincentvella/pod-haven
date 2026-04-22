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

function getTagContent(xml: string, tag: string): string | null {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`,
    "i",
  );
  const m = xml.match(re);
  if (!m) return null;
  const v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/s);
  return (cdata ? cdata[1] : v) || null;
}

function parseDate(s: string | null): number | null {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.getTime();
}

function parseEnclosures(
  itemXml: string,
): { url: string; length: string; type: string }[] | null {
  const re = /<enclosure([^>]*?)(?:\s*\/>|>)/gi;
  const results: { url: string; length: string; type: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(itemXml)) !== null) {
    const attrs = m[1];
    const url = attrs.match(/url="([^"]*)"/i)?.[1] ?? "";
    const length = attrs.match(/length="([^"]*)"/i)?.[1] ?? "";
    const type = attrs.match(/type="([^"]*)"/i)?.[1] ?? "";
    if (url) results.push({ url, length, type });
  }
  return results.length ? results : null;
}

function parsePodcastChaptersUrl(itemXml: string): string | null {
  const re = /<podcast:chapters[^>]+url="([^"]+)"/i;
  return itemXml.match(re)?.[1] ?? null;
}

// Prefer JSON/SRT/VTT/plain; return the first viable transcript URL.
function parsePodcastTranscriptUrl(itemXml: string): string | null {
  const re = /<podcast:transcript([^>]+)\/?>/gi;
  const preferred = ["application/json", "application/srt", "text/vtt", "text/plain", "text/html"];
  const found: { url: string; type: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(itemXml)) !== null) {
    const attrs = m[1];
    const url = attrs.match(/url="([^"]+)"/i)?.[1];
    const type = attrs.match(/type="([^"]+)"/i)?.[1] ?? "";
    if (url) found.push({ url, type: type.toLowerCase() });
  }
  if (!found.length) return null;
  for (const p of preferred) {
    const hit = found.find((f) => f.type === p);
    if (hit) return hit.url;
  }
  return found[0].url;
}

function parseItem(itemXml: string): RssItem {
  const pubDate = getTagContent(itemXml, "pubDate");
  const created = parseDate(pubDate);
  return {
    id: getTagContent(itemXml, "guid"),
    title: getTagContent(itemXml, "title"),
    description: getTagContent(itemXml, "description"),
    content_encoded: getTagContent(itemXml, "content:encoded"),
    link: getTagContent(itemXml, "link"),
    published: created,
    created,
    category: getTagContent(itemXml, "category"),
    enclosures: parseEnclosures(itemXml),
    itunes_duration: getTagContent(itemXml, "itunes:duration"),
    itunes_episode_type: getTagContent(itemXml, "itunes:episodeType"),
    chaptersUrl: parsePodcastChaptersUrl(itemXml),
    transcriptUrl: parsePodcastTranscriptUrl(itemXml),
  };
}

export async function* parseFeedItems(
  feedUrl: string,
  newerThan?: number,
): AsyncGenerator<RssItem> {
  const response = await fetch(feedUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status} fetching feed`);
  const xml = await response.text();

  let pos = 0;

  while (true) {
    const plain = xml.indexOf("<item>", pos);
    const withAttrs = xml.indexOf("<item ", pos);
    let start =
      plain === -1
        ? withAttrs
        : withAttrs === -1
          ? plain
          : Math.min(plain, withAttrs);
    if (start === -1) break;

    const end = xml.indexOf("</item>", start);
    if (end === -1) break;

    const itemXml = xml.slice(start, end + 7);
    const item = parseItem(itemXml);

    // RSS feeds are newest-first; stop once we hit the cutoff
    if (newerThan !== undefined && item.created !== null && item.created <= newerThan) {
      break;
    }

    yield item;
    pos = end + 7;
  }
}
