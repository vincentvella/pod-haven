import { buildOpml, parseOpml } from "@/services/opml/opml";
import { getFileExtension } from "@/services/fs/getFileExtension";

jest.mock("@/db/db", () => ({ db: {} }));

test("survives a round trip", () => {
  const shows = [
    { collectionName: `Tom & "Jo" <live>`, feedUrl: "https://a.co/feed?a=1&b=2" },
    { collectionName: null, feedUrl: "https://b.co/feed" },
    { collectionName: "No address", feedUrl: null },
  ];
  expect(parseOpml(buildOpml(shows))).toEqual([
    { title: `Tom & "Jo" <live>`, feedUrl: "https://a.co/feed?a=1&b=2" },
    { title: null, feedUrl: "https://b.co/feed" },
  ]);
});

test("reads other apps' files", () => {
  const xml = `<opml><body><outline text='Folder'><outline type='rss' text='It&apos;s on' XMLURL='https://a.co/1'/>
    <outline xmlUrl="https://a.co/1" text="Again"/></outline></body></opml>`;
  expect(parseOpml(xml)).toEqual([{ title: "It's on", feedUrl: "https://a.co/1" }]);
});

test.each([
  ["https://a.co/x.MP3?token=1.2", "mp3"],
  ["https://a.co/x.m4a#t=1", "m4a"],
  ["https://a.co/episode/1.0", "mp3"],
  ["https://a.co/download", "mp3"],
])("extension of %s", (url, ext) => expect(getFileExtension(url)).toBe(ext));
