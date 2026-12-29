import { parseChannel, parseItem, splitItems } from "@/services/rss/parseRss";
import { decodeEntities } from "@/services/rss/xml";
import { stripHtml } from "@/utils/html";

const item = (body: string) => parseItem(`<item>${body}</item>`);

test("decodes titles and addresses", () => {
  const ep = item(`<title>Q&amp;A with Tom &#8217;n&#x2019; Jo</title>
    <enclosure url="https://a.co/x.mp3?a=1&amp;b=2" length="9" type="audio/mpeg"/>`);
  expect(ep.title).toBe("Q&A with Tom ’n’ Jo");
  expect(ep.enclosures![0].url).toBe("https://a.co/x.mp3?a=1&b=2");
});

test("reads single-quoted attributes, any order, with > inside", () => {
  const ep = item(`<enclosure type='audio/mpeg' url='https://a.co/x.mp3?q=">"'/>`);
  expect(ep.enclosures).toEqual([{ url: 'https://a.co/x.mp3?q=">"', length: "", type: "audio/mpeg" }]);
});

test("keeps HTML in show notes, escaped or in CDATA", () => {
  expect(item("<description>&lt;p&gt;Hi&lt;/p&gt;</description>").description).toBe("<p>Hi</p>");
  expect(item("<description><![CDATA[<p>1 &lt; 2</p>]]></description>").description).toBe("<p>1 &lt; 2</p>");
});

test("keeps the guid exactly as written and falls back to the audio address", () => {
  expect(item(`<guid isPermaLink="false">a?x=1&amp;y=2</guid>`).id).toBe("a?x=1&amp;y=2");
  expect(item(`<enclosure length="1" url="https://a.co/1.mp3?a=1&amp;b=2"/>`).id).toBe("https://a.co/1.mp3?a=1&amp;b=2");
});

test("an unreadable date is no date", () => {
  expect(item("<pubDate>soon</pubDate>").created).toBeNull();
  expect(item("<pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate>").created).toBe(Date.UTC(2026, 11, 28, 10));
});

test("picks the richest transcript", () => {
  const ep = item(`<podcast:transcript url="a.html" type="text/html"/><podcast:transcript url="a.vtt" type="text/vtt"/>`);
  expect(ep.transcriptUrl).toBe("a.vtt");
});

test("a feed cut off halfway gives the items that arrived", () => {
  expect([...splitItems("<channel><item><title>1</title></item><item><title>2</ti")]).toHaveLength(1);
  expect([...splitItems("<html>nope</html>")]).toHaveLength(0);
});

test("reads the show's own details, not an episode's", () => {
  const xml = `<channel><image><title>Logo</title><url>https://a.co/i.png</url></image><title>The Show</title>
    <itunes:author>Jo</itunes:author><item><title>Ep</title><itunes:image href="ep.png"/></item></channel>`;
  expect(parseChannel(xml)).toEqual({ title: "The Show", author: "Jo", artworkUrl: "https://a.co/i.png" });
});

test("leaves unknown entities alone", () => {
  expect(decodeEntities("&bogus; &#0; &amp;lt;")).toBe("&bogus; &#0; &lt;");
  expect(stripHtml("<p>Tom &amp; Jo</p><p>x</p>")).toBe("Tom & Jo x");
});
