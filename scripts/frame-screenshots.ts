// Turns the captures from screenshots.sh into App Store panels: a caption, and the screen sliding into the
// app's pocket. App Review turned down plain screenshots for another of our apps.
//   bun scripts/frame-screenshots.ts captures-folder output-folder
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { light } from "../constants/palette";

const [source, output] = process.argv.slice(2).map((p) => resolve(p));
if (!output) throw new Error("usage: bun scripts/frame-screenshots.ts captures-folder output-folder");

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PHONE = "iPhone 17 Pro";
const TABLET = "iPad Pro 13-inch (M5)";
const SIZES: Record<string, [width: number, height: number]> = {
  [PHONE]: [1206, 2622],
  "iPhone 17 Pro Max": [1320, 2868],
  [TABLET]: [2064, 2752],
};

type Panel = { shot: number; title: string; text: string; both?: boolean; tablet?: boolean };
const PANELS: Panel[] = [
  { shot: 1, title: "Your podcasts, in your pocket", text: "Follow a show and its newest episode is waiting in your queue.", tablet: true },
  { shot: 2, title: "Pick up where you stopped", text: "Your place is kept in every episode, and each show keeps its own speed.", tablet: true },
  { shot: 3, title: "Keep the good parts", text: "Bookmark a moment, give it a name and jump straight back to it." },
  { shot: 4, title: "A place for every show", text: "Folders for the commute, the kitchen and the last hour of the day.", tablet: true },
  { shot: 5, title: "Catch up in your own time", text: "Older episodes wait on the show's page. Download a few for the flight." },
  { shot: 2, title: "Start here, finish there", text: "Add an account to keep your iPhone and iPad in the same place. It's optional.", both: true },
];

/** The icon's sound wave, running along the pocket. It fills as the story goes on. */
function wave(progress: number) {
  const bars = 41;
  return Array.from({ length: bars }, (_, i) => {
    const height = 22 + 58 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6));
    return `<i style="height:${height}%;background:${(i + 0.5) / bars < progress ? light.glow : "#ffffff55"}"></i>`;
  }).join("");
}

function page(device: string, panel: Panel, progress: number) {
  const [w, h] = SIZES[device];
  const tablet = device === TABLET;
  const shot = (from: string) => `file://${encodeURI(join(source, from, `${panel.shot}.jpg`))}`;
  const u = w / 100;
  const screens = panel.both
    ? `<img class="ipad" src="${shot(TABLET)}"><img class="front" src="${shot(device)}">`
    : `<img class="screen" src="${shot(device)}">`;
  return `<!doctype html><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0 }
    body { width: ${w}px; height: ${h}px; overflow: hidden; position: relative; background: #d3e0ca; font-family: system-ui, "Helvetica Neue"; color: ${light.ink} }
    header { position: absolute; top: ${h * 0.045}px; left: ${u * 8}px; right: ${u * 8}px; text-align: center }
    h1 { font-size: ${u * (tablet ? 6.6 : 9.2)}px; line-height: 1.06; letter-spacing: -0.015em; font-weight: 700; max-width: ${tablet ? 100 : 86}%; margin: 0 auto; text-wrap: balance }
    p { margin: ${u * 2.4}px auto 0; font-size: ${u * (tablet ? 2.9 : 4.1)}px; line-height: 1.35; color: #37432f; text-wrap: balance }
    img { position: absolute; border: ${u * (tablet ? 1.1 : 1.6)}px solid #171a16; background: #171a16; box-shadow: 0 ${u}px ${u * 5}px #1a1e1940 }
    .screen { width: ${tablet ? 78 : 77}%; left: ${tablet ? 11 : 11.5}%; top: ${h * (tablet ? 0.2 : 0.235)}px; border-radius: ${u * (tablet ? 3 : 11)}px }
    .ipad { width: 104%; left: 24%; top: ${h * 0.245}px; border-radius: ${u * 4}px }
    .front { width: 54%; left: 5%; top: ${h * 0.4}px; border-radius: ${u * 8}px }
    .hem { position: absolute; left: 0; right: 0; bottom: ${h * 0.099}px; height: ${h * 0.022}px; background: ${light.glow}; box-shadow: 0 -${u * 0.6}px ${u * 3}px #1a1e1933 }
    .gap { position: absolute; left: 0; right: 0; bottom: 0; height: ${h * 0.1}px; background: #d3e0ca }
    .pocket { position: absolute; left: 0; right: 0; bottom: 0; height: ${h * 0.092}px; padding: ${h * 0.02}px ${u * 8}px; background: ${light.moss}; display: flex; align-items: center; justify-content: space-between }
    .pocket i { width: ${u * 1.1}px; border-radius: ${u}px }
  </style><header><h1>${panel.title}</h1><p>${panel.text}</p></header>${screens}
  <div class="gap"></div><div class="hem"></div><div class="pocket">${wave(progress)}</div>`;
}

for (const device of readdirSync(source).filter((d) => SIZES[d])) {
  const panels = PANELS.filter((p) => device !== TABLET || p.tablet);
  const folder = join(output, device);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const [i, panel] of panels.entries()) {
    const html = join(folder, `${i + 1}.html`);
    const png = join(folder, `${i + 1}.png`);
    const jpg = join(folder, `${i + 1}.jpg`);
    writeFileSync(html, page(device, panel, (i + 1) / panels.length));
    const [w, h] = SIZES[device];
    execFileSync(CHROME, ["--headless", "--hide-scrollbars", "--force-device-scale-factor=1", "--allow-file-access-from-files", `--window-size=${w},${h}`, `--screenshot=${png}`, `file://${encodeURI(html)}`], { stdio: "ignore" });
    // JPEG, because App Store Connect refuses transparency
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "95", png, "--out", jpg], { stdio: "ignore" });
    rmSync(html);
    rmSync(png);
  }
}
