import { convertItunesDuraitonToSeconds } from "@/services/audio/convertEpisodesToTracks";

const handlers: Record<string, (e: any) => any> = {};
const mockPlayer = {
  addEventListener: (name: string, fn: any) => {
    const before = handlers[name];
    handlers[name] = before ? async (e) => { await before(e); await fn(e); } : fn;
  },
  play: jest.fn(async () => {}), pause: jest.fn(async () => {}),
  seekTo: jest.fn(async () => {}), setRate: jest.fn(async () => {}),
};
const mockSettings = { playbackSpeed: 1, autoAdvance: true };
const mockShared: number[] = [];
const mockSaved: Record<number, { progress: number; listened?: boolean }> = {};

jest.mock("react-native-track-player", () => ({
  __esModule: true,
  get default() { return mockPlayer; },
  Event: new Proxy({}, { get: (_, name) => name }),
}));
jest.mock("@/services/downloads/downloads", () => ({ removeDownload: jest.fn() }));
jest.mock("@/hooks/useSettings", () => ({ getSettings: async () => mockSettings }));
jest.mock("@/hooks/usePodcastSpeeds", () => ({ getPodcastSpeed: async (_: string, d: number) => d }));
jest.mock("@/services/audio/progressHandlers", () => ({
  getResumePosition: (id: number) => (mockSaved[id]?.listened ? 0 : mockSaved[id]?.progress ?? 0),
  markEpisodeAsListened: async (id: number) => { mockSaved[id] = { ...mockSaved[id], listened: true }; },
  sharePosition: (id: number) => { mockShared.push(mockSaved[id]?.progress ?? 0); },
  saveEpisodeProgress: async (id: number, progress: number) => { mockSaved[id] = { ...mockSaved[id], progress }; },
}));

const one = { id: "1", duration: 0 };
const two = { id: "2", duration: 600 };
const start = (track: any) => handlers.PlaybackActiveTrackChanged({ track });
const tick = (position: number, duration = 600) => handlers.PlaybackProgressUpdated({ position, duration, track: 0 });

beforeEach(async () => {
  jest.resetModules();
  jest.clearAllMocks();
  mockSettings.autoAdvance = true;
  for (const k of Object.keys(mockSaved)) delete mockSaved[+k];
  for (const k of Object.keys(handlers)) delete handlers[k];
  mockShared.length = 0;
  await require("@/services/audio/PlaybackService")();
});

test("moving on resumes the next episode instead of wiping its place", async () => {
  mockSaved[2] = { progress: 300 };
  await start(one);
  await tick(599);
  const moving = handlers.PlaybackActiveTrackChanged({ track: two, lastTrack: one, lastPosition: 600 });
  await tick(1);
  await moving;
  expect(mockSaved[1].listened).toBe(true);
  expect(mockSaved[2].progress).toBe(300);
  expect(mockPlayer.seekTo).toHaveBeenCalledWith(300);
});

test("leaving an episode early saves the place, even when the feed gives no length", async () => {
  await start(one);
  await tick(4);
  await handlers.PlaybackActiveTrackChanged({ track: two, lastTrack: one, lastPosition: 4.6 });
  expect(mockSaved[1]).toEqual({ progress: 4.6 });
});

test("other devices hear about a place on pausing, on moving on and every five minutes", async () => {
  await start(two);
  handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: true });
  await tick(10);
  expect(mockShared).toEqual([]);
  const now = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 5.5 * 60_000);
  await tick(340);
  await tick(341);
  expect(mockShared).toEqual([340]);
  await handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: false });
  await handlers.PlaybackActiveTrackChanged({ track: one, lastTrack: two, lastPosition: 350 });
  expect(mockShared).toEqual([340, 341, 350]);
  now.mockRestore();
});

test("the last episode in the queue counts as listened", async () => {
  await start(two);
  await tick(599);
  await handlers.PlaybackQueueEnded({ position: 600, track: 0 });
  expect(mockSaved[2].listened).toBe(true);
});

test("auto-advance off pauses at the end", async () => {
  mockSettings.autoAdvance = false;
  await start(two);
  await tick(599);
  await handlers.PlaybackActiveTrackChanged({ track: one, lastTrack: two, lastPosition: 600 });
  expect(mockPlayer.pause).toHaveBeenCalled();
});

test("after a call, plays on only if the call is what stopped it", async () => {
  handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: true });
  handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: false }); // iOS stops the player first
  await handlers.RemoteDuck({ paused: true });
  await handlers.RemoteDuck({ paused: false });
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);

  handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: true });
  handlers.PlaybackPlayWhenReadyChanged({ playWhenReady: false });
  jest.spyOn(Date, "now").mockReturnValue(Date.now() + 60_000);
  await handlers.RemoteDuck({ paused: true });
  await handlers.RemoteDuck({ paused: false });
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  jest.restoreAllMocks();
});

test.each([["1:02:03", 3723], ["02:03", 123], ["45", 45], ["", 0], ["an hour", 0]])(
  "duration %s", (s, n) => expect(convertItunesDuraitonToSeconds(s)).toBe(n));

test("the sleep timer pauses at the end of the episode, once", async () => {
  require("@/services/audio/sleepTimer").setSleepTimer({ mode: "endOfEpisode" });
  await start(one);
  await tick(599);
  await handlers.PlaybackActiveTrackChanged({ track: two, lastTrack: one, lastPosition: 600 });
  expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  expect(require("@/services/audio/sleepTimer").sleepsAtEnd()).toBe(false);
});

test("the sleep timer pauses when its time is up, and not after it is turned off", () => {
  jest.useFakeTimers();
  const { sleepIn, setSleepTimer } = require("@/services/audio/sleepTimer");
  sleepIn(15);
  jest.advanceTimersByTime(14 * 60_000);
  expect(mockPlayer.pause).not.toHaveBeenCalled();
  jest.advanceTimersByTime(61_000);
  expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  sleepIn(15);
  setSleepTimer({ mode: "off" });
  jest.advanceTimersByTime(16 * 60_000);
  expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
