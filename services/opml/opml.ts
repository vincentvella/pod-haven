import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { db } from "@/db/db";
import { podcasts } from "@/db/schema";

type OpmlEntry = { title: string; feedUrl: string };

export function parseOpml(xml: string): OpmlEntry[] {
  const results: OpmlEntry[] = [];
  // Match all <outline> tags that have xmlUrl attributes
  const re = /<outline[^>]+xmlUrl="([^"]+)"[^>]*(?:text|title)="([^"]*)"[^>]*\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    results.push({ feedUrl: m[1], title: m[2] });
  }
  // Also try reversed attribute order (title before xmlUrl)
  const re2 = /<outline[^>]+(?:text|title)="([^"]*)"[^>]*xmlUrl="([^"]+)"[^>]*\/?>/gi;
  while ((m = re2.exec(xml)) !== null) {
    if (!results.find((r) => r.feedUrl === m![2])) {
      results.push({ feedUrl: m[2], title: m[1] });
    }
  }
  return results;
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
  <head><title>Pod Haven Subscriptions</title></head>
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

export async function importOpml(): Promise<OpmlEntry[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["text/xml", "application/xml", "text/x-opml", "*/*"],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) return [];
  const xml = await FileSystem.readAsStringAsync(result.assets[0].uri);
  return parseOpml(xml);
}

export async function exportOpml(): Promise<void> {
  const saved = await db.select({
    collectionName: podcasts.collectionName,
    feedUrl: podcasts.feedUrl,
  }).from(podcasts);

  const xml = buildOpml(saved);
  const path = FileSystem.cacheDirectory + "pod-haven-subscriptions.opml";
  await FileSystem.writeAsStringAsync(path, xml);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(path, {
      mimeType: "text/x-opml",
      dialogTitle: "Export subscriptions",
    });
  }
}
