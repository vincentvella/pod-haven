// Builds podpocket.app into site/dist: `bun run site`. The pages are in site/, the covers are the store screenshots' own.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dark, light } from "../constants/palette";
import { EPISODES, SHOWS } from "../services/sampleShows";

const SITE = join(__dirname, "../site");
const DIST = join(SITE, "dist");

const image = (art: string) => `<img src="${art.replace(/'/g, "%27")}" alt="">`;

/** Looks random, but is the same in every build. */
const wobble = (i: number) => Math.sin((i + 1) ** 2 * 12.9898);

const BARS = 64;
const PIECES: Record<string, string> = {
  colors: Object.entries(light).map(([name, color]) => `--${name}: light-dark(${color}, ${dark[name as keyof typeof dark]});`).join(" "),
  covers: SHOWS.map(({ art }, i) => image(art).replace(">", ` style="--tilt:${(wobble(i) * 5).toFixed(1)}deg;--down:${Math.round(29 + wobble(i + 3) * 10)}%">`)).join(""),
  wave: Array.from({ length: BARS }, (_, i) => {
    const height = Math.round(12 + 52 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)));
    return `<i style="--h:${height}%"${i < BARS * EPISODES[0].at! ? ' class="heard"' : ""}></i>`;
  }).join(""),
  queue: EPISODES.slice(0, 4).map(({ show, title, minutes, at }) => {
    const left = at ? `${Math.round(minutes * (1 - at))} min left` : `${minutes} min`;
    return `<li>${image(SHOWS[show].art)}<div><b>${title}</b><span>${SHOWS[show].name} · ${left}</span>${at ? `<u style="--heard:${at * 100}%"></u>` : ""}</div></li>`;
  }).join("\n"),
};

const PAGES = [
  { path: "/", file: "index.html", title: "Podpocket: podcasts, kept on your device", description: "A podcast player for iPhone and iPad with a queue that fills itself. No account needed, no analytics and no tracking." },
  { path: "/privacy", file: "privacy.html", title: "Privacy · Podpocket", description: "What Podpocket keeps on your device, what an account stores, and how to delete it." },
  { path: "/support", file: "support.html", title: "Support · Podpocket", description: "Help with importing podcasts, playback and your account, and how to reach us." },
];

const read = (file: string) => readFileSync(join(SITE, file), "utf8");
const fill = (html: string, values: Record<string, string>) =>
  html.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Nothing called ${key}`);
    return values[key];
  });

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
writeFileSync(join(DIST, "style.css"), fill(read("style.css").replace(/^\/\*.*\*\/\n/, ""), PIECES));
cpSync(join(SITE, "../assets/images/icon.png"), join(DIST, "icon.png"));

for (const { path, file, title, description } of PAGES) {
  const content = fill(read(file), PIECES);
  const html = fill(read("layout.html"), { title, description, url: `https://podpocket.app${path}`, content })
    .replace(`<a href="${path}"`, `<a href="${path}" aria-current="page"`);
  for (const [, link] of html.matchAll(/href="(\/[a-z]*)["#]/g)) {
    if (!PAGES.some((p) => p.path === link)) throw new Error(`${file} links to ${link}, which doesn't exist`);
  }
  mkdirSync(join(DIST, path), { recursive: true });
  writeFileSync(join(DIST, path, "index.html"), html);
}
console.log(`Built ${PAGES.length} pages in site/dist`);
