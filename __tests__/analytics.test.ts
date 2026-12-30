import { openAnalytics } from "@/services/analytics/analytics";
import { clean } from "@/services/analytics/clean";

const mockKept = new Map<string, string>();
const mockMade: { key: string; options: any; calls: string[] }[] = [];
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemSync: (k: string) => mockKept.get(k) ?? null, setItemSync: (k: string, v: string) => void mockKept.set(k, v) },
}));
jest.mock("posthog-react-native", () => ({
  PostHogPersistedProperty: { Queue: "queue" },
  PostHog: class {
    calls: string[] = [];
    constructor(key: string, options: any) {
      mockMade.push({ key, options, calls: this.calls });
    }
    capture = (event: string) => void this.calls.push(event);
    screen = (name: string) => void this.calls.push(`screen ${name}`);
    reset = () => void this.calls.push("reset");
    setPersistedProperty = (key: string, value: unknown) => void this.calls.push(`${key} = ${value}`);
    optIn = () => void this.calls.push("optIn");
    optOut = () => void this.calls.push("optOut");
  },
}));

beforeEach(() => {
  mockKept.clear();
  mockMade.length = 0;
});

const error = (value: string) => ({ event: "$exception", properties: { $exception_list: [{ type: "Error", value, stacktrace: { frames: [] } }] } });
const sent = (value: string) => JSON.stringify(clean(error(value) as never));

test("does nothing without a key", () => {
  expect(openAnalytics("")).toBeNull();
  expect(mockMade).toEqual([]);
});

test("someone who turned it off in an earlier build stays off", () => {
  mockKept.set("analytics", "off");
  const analytics = openAnalytics("phc_test")!;
  analytics.capture("episode played", {});
  expect(analytics.isOn()).toBe(false);
  expect(mockMade).toEqual([]);
});

test("a random ID kept by an earlier build counts as on", () => {
  mockKept.set("analytics", "2b1c0e3a-0000-4000-8000-000000000000");
  const analytics = openAnalytics("phc_test")!;
  analytics.capture("episode played", {});
  expect(analytics.isOn()).toBe(true);
  expect(mockMade[0].calls).toEqual(["episode played"]);
  expect(mockMade[0].options).toMatchObject({ personProfiles: "never", disableGeoip: true });
});

test("turning it off forgets the ID and is remembered", () => {
  const analytics = openAnalytics("phc_test")!;
  analytics.setOn(false);
  expect(mockMade[0].calls).toEqual(["reset", "queue = null", "optOut"]);
  expect(openAnalytics("phc_test")!.isOn()).toBe(false);
  analytics.setOn(true);
  expect(mockMade[0].calls).toEqual(["reset", "queue = null", "optOut", "optIn"]);
  expect(openAnalytics("phc_test")!.isOn()).toBe(true);
});

test("the link that opened the app never leaves the device", () => {
  const out = clean({ event: "Application Opened", properties: { url: "podpocket://podcast/secret", from_background: false } } as never);
  expect(out?.properties).toEqual({ from_background: false, app: "podpocket" });
});

test("error messages that could name a podcast are removed, the rest of the report stays", () => {
  for (const m of [
    "Could not load https://feeds.test/private/token123",
    "UNIQUE constraint failed: token123",
    "Cannot read property 'title' of undefined: token123",
  ])
    expect(sent(m)).not.toMatch(/token123/);
  expect(sent("anything")).toContain("stacktrace");
  expect(sent("Cannot read property 'title' of undefined")).toContain("'title' of undefined");
});
