import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { db } from "@/db/db";
import { podcasts } from "@/db/schema";
import { parseAttributes } from "@/services/rss/xml";

type OpmlEntry = { title: string | null; feedUrl: string };

export function parseOpml(xml: string): OpmlEntry[] {
  const entries = new Map<string, OpmlEntry>();
  for (const [tag] of xml.matchAll(/<outline\s(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const { xmlurl: feedUrl, title, text } = parseAttributes(tag);
    if (feedUrl && !entries.has(feedUrl)) {
      entries.set(feedUrl, { feedUrl, title: title || text || null });
    }
  }
  return [...entries.values()];
}

export function buildOpml(entries: { collectionName: string | null; feedUrl: string | null }[]): string {
  const outlines = entries
    .filter((e) => e.feedUrl)
    .map(
      (e) =>
        `    <outline type="rss" text="${escape(e.collectionName ?? "")}" title="${escape(e.collectionName ?? "")}" xmlUrl="${escape(e.feedUrl!)}"/>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Podpocket Subscriptions</title></head>
  <body>
    <outline text="Subscriptions" title="Subscriptions">
${outlines}
    </outline>
  </body>
</opml>`;
}

function escape(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function importOpml(): Promise<OpmlEntry[] | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/xml", "application/xml", "text/x-opml", "*/*"],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const xml = await FileSystem.readAsStringAsync(result.assets[0].uri);
  return parseOpml(xml);
}

export async function exportOpml(): Promise<void> {
  const saved = await db.select({
    collectionName: podcasts.collectionName,
    feedUrl: podcasts.feedUrl,
  }).from(podcasts);

  const xml = buildOpml(saved);
  const path = FileSystem.cacheDirectory + "podpocket-subscriptions.opml";
  await FileSystem.writeAsStringAsync(path, xml);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(path, {
      mimeType: "text/x-opml",
      dialogTitle: "Export subscriptions",
    });
  }
}
