import type { PostHogOptions } from "posthog-react-native";

type BeforeSend = Extract<NonNullable<PostHogOptions["before_send"]>, (...args: never[]) => unknown>;

// Messages React Native itself writes, which name code and never what someone typed or follows. Any other
// message (a feed's, SQLite's, JSON.parse's) could quote a podcast, a private feed address or a search.
const SAFE_MESSAGE =
  /^(Cannot (read|set) propert(y|ies) '[\w$]+' of (undefined|null)|Cannot read property of (undefined|null)|Property '[\w$]+' doesn't exist|(undefined|null|Object) is not a function|Cannot convert (undefined|null) value to object|iterator method is not callable|Maximum call stack size exceeded.*|Network request failed|Aborted)$/;

/** The last stop before anything leaves the device: adds which app it is, and takes out links and error messages. */
export const clean: BeforeSend = (event) => {
  const { url, $exception_list, $exception_message, $exception_steps, ...properties } = event.properties ?? {};
  if (Array.isArray($exception_list)) {
    properties.$exception_list = ($exception_list as { value?: string }[]).map((e) => ({
      ...e,
      value: SAFE_MESSAGE.test(e.value ?? "") ? e.value : "Message removed",
    })) as never;
  }
  return { ...event, properties: { ...properties, app: "podpocket" } };
};
