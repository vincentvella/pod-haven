import { randomUUID } from "node:crypto";
import { openAnalytics, uuidv7 } from "@/services/analytics/analytics";

jest.mock("expo-sqlite/kv-store", () => ({ __esModule: true, default: {} }));

const realFetch = globalThis.fetch;
let sent: any[] = [];
beforeEach(() => {
  sent = [];
  globalThis.fetch = (async (_: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string).batch[0]);
    return {};
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

function open(saved: string | null = null) {
  const kept = { value: saved };
  const store = { get: () => kept.value, set: (v: string) => void (kept.value = v) };
  return { kept, analytics: openAnalytics({ key: "phc_test", version: "1.0.0", properties: { platform: "test" }, store, randomUUID: () => randomUUID() })! };
}

test("does nothing without a key", () => {
  expect(openAnalytics({ key: "", version: "1", properties: {}, store: { get: () => null, set() {} }, randomUUID: () => randomUUID() })).toBeNull();
});

test("events are anonymous, carry the app, and keep one id", () => {
  const { analytics, kept } = open();
  analytics.capture("$screen", { $screen_name: "podcast/[id]" });
  analytics.capture("episode played", {});
  expect(sent[0]).toMatchObject({
    event: "$screen",
    distinct_id: kept.value,
    options: { process_person_profile: false },
    properties: { app: "podpocket", platform: "test", $screen_name: "podcast/[id]", $geoip_disable: true },
  });
  expect(sent[1].distinct_id).toBe(sent[0].distinct_id);
  expect(sent[1].session_id).toBe(sent[0].session_id);
  expect(sent[1].uuid).not.toBe(sent[0].uuid);
});

test("turned off, it sends nothing and forgets the id", () => {
  const { analytics, kept } = open("old-id");
  analytics.setOn(false);
  analytics.capture("episode played", {});
  expect(sent).toEqual([]);
  expect(kept.value).toBe("off");
  analytics.setOn(true);
  analytics.capture("episode played", {});
  expect(sent[0].distinct_id).not.toBe("old-id");
});

test("a new session starts after 30 idle minutes", () => {
  const { analytics } = open();
  const start = Date.parse("2026-12-30T10:00:00Z");
  jest.useFakeTimers();
  for (const minutes of [0, 29, 58, 89]) {
    jest.setSystemTime(new Date(start + minutes * 60_000));
    analytics.capture("episode played", {});
  }
  const ids = sent.map((e) => e.session_id);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).toBe(ids[0]);
  expect(ids[3]).not.toBe(ids[0]);
});

test("a broken store never throws", () => {
  const store = { get: () => { throw new Error("disk"); }, set() {} };
  openAnalytics({ key: "k", version: "1", properties: {}, store, randomUUID: () => randomUUID() })!.capture("episode played", {});
});

test("uuidv7 carries the time", () => {
  const at = Date.parse("2026-12-30T10:00:00Z");
  const id = uuidv7(randomUUID(), at);
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(parseInt(id.replaceAll("-", "").slice(0, 12), 16)).toBe(at);
});
