// Anonymous usage counts and error reports, sent to PostHog under a random ID.
// Only send what's listed in `Events`: never a podcast, an episode, a feed address, a search or anything typed.
import Storage from "expo-sqlite/kv-store";
import { PostHog, PostHogPersistedProperty } from "posthog-react-native";
import { clean } from "./clean";

/** What the app counts itself. PostHog's library adds installs, updates, opens and leaving the app. */
export type Events = {
  "podcast added": Record<string, never>;
  "subscriptions imported": Record<string, never>;
  "episode played": Record<string, never>;
  "episode finished": Record<string, never>;
  "episode downloaded": { result: "ok" | "failed" };
  "bookmark added": Record<string, never>;
};

// "off" when someone has turned it off. Earlier builds kept their random ID here, which counts as on.
const SETTING = "analytics";
const OFF = "off";

export function openAnalytics(key: string | undefined) {
  if (!key) return null;
  let client: PostHog | undefined;
  const isOn = () => Storage.getItemSync(SETTING) !== OFF;

  // Made only while sharing is on: even opted out, the library fetches its settings from PostHog.
  function start() {
    client ??= new PostHog(key!, {
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      customStorage: { getItem: (k) => Storage.getItemSync(k), setItem: (k, v) => Storage.setItemSync(k, v) },
      personProfiles: "never",
      disableGeoip: true,
      disableSurveys: true,
      disableRemoteFeatureFlags: true,
      before_send: clean,
      errorTracking: { autocapture: { uncaughtExceptions: true, unhandledRejections: true, console: [] } },
    });
  }
  if (isOn()) start();

  return {
    capture: <E extends keyof Events>(event: E, extra: Events[E]) => client?.capture(event, extra),
    screen: (name: string) => void client?.screen(name),
    isOn,
    /** Turning it off forgets the ID, so turning it back on starts as someone new. */
    setOn(on: boolean) {
      if (on === isOn()) return;
      Storage.setItemSync(SETTING, on ? "on" : OFF);
      if (on) {
        start();
        client?.optIn();
      } else {
        client?.reset();
        client?.setPersistedProperty(PostHogPersistedProperty.Queue, null); // reset keeps what hasn't been sent yet
        client?.optOut();
      }
    },
  };
}

// Only production builds have a key. Store-screenshot builds inherit it, and send nothing.
export const analytics = openAnalytics(
  process.env.EXPO_PUBLIC_STORE_SCREENSHOTS === "1" ? undefined : process.env.EXPO_PUBLIC_POSTHOG_KEY,
);
