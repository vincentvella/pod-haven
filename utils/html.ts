import { decodeEntities } from "@/services/rss/xml";

export function stripHtml(html: string): string {
  return decodeEntities(html.replace(/<\/?[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}
