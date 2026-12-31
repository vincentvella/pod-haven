// The signed-in account, if there is one. Everything the person does is written down here with `record`;
// what other devices did comes back through library.ts.
import { randomUUID } from "expo-crypto";
import Storage from "expo-sqlite/kv-store";
import { and, eq } from "drizzle-orm";
import { useEffect, useState } from "react";
import type { SyncAccount, SyncState } from "tidesync/expo";
import { definition, episodes, MAX_EPISODES, shows, type Change, type Item } from "./definition";
import migrations from "./migrations.gen";
import { feedKey } from "./rules";

const cloud = process.env.EXPO_PUBLIC_SYNC_CLOUD;
export const clerkKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

export type Account = SyncAccount<Change>;

const chunks = <T>(all: T[], size: number) =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));

// The cloud keeps each change in one row of at most 2 MB, and an item can hold 200 episodes
const ITEMS_PER_CHANGE = 10;

type States = Extract<Item, { type: "state" }>["episodes"];
/** Items for any number of one show's episodes. "state" is what the person did, "assume" what a device worked out. */
export const stateItems = (type: "state" | "assume", feed: string, episodes: States): Item[] =>
  chunks(episodes, MAX_EPISODES).map((some) => ({ type, feed, episodes: some }));

let account: Account | null = null;
let early: Item[] = [];

async function open(): Promise<Account | null> {
  if (!cloud || !clerkKey) return null;
  try {
    const { openSync } = require("tidesync/expo") as typeof import("tidesync/expo");
    account = await openSync({ definition, migrations, scheme: "podpocket", config: { cloud } });
    record(...early);
  } catch (e) {
    // The library works without it, so never keep the app from opening
    console.warn("[sync] couldn't open", e);
  }
  early = [];
  return account;
}

/** Null in a build without a cloud, where the app says nothing about sync. */
export const opened = open();
let opening = !!(cloud && clerkKey);
opened.then(() => (opening = false));

/** Tells the person's other devices about something they did. Does nothing when they aren't signed in. */
export function record(...items: Item[]) {
  if (!account) {
    if (opening) early.push(...items);
    return;
  }
  if (!account.state().signedIn) return;
  try {
    account.change(...chunks(items, ITEMS_PER_CHANGE).map((some) => ({ id: randomUUID(), items: some })));
  } catch (e) {
    // What they did on this device must work regardless
    console.warn("[sync] not recorded", e);
  }
}

const DEVICE = "sync.device";
const MERGED = "sync.merged";

/** Tells this device's saved places from the others'. New at every sign-in, because a backup copies it to a new phone. */
export function deviceId(): string {
  const known = Storage.getItemSync(DEVICE);
  if (known) return known;
  const id = randomUUID();
  Storage.setItemSync(DEVICE, id);
  return id;
}

/** Whose account this device's library has been added to. */
export const mergedUser = () => Storage.getItemSync(MERGED);
export const setMergedUser = (user: string) => Storage.setItemSync(MERGED, user);

/** What the account says about a show, or null when it says nothing. */
export function syncedShow(feedUrl: string) {
  const user = account?.state().user;
  if (!account || !user || mergedUser() !== user) return null;
  const feed = feedKey(feedUrl);
  return account.read((db) => {
    const show = db.select().from(shows).where(and(eq(shows.feed, feed), eq(shows.removed, false))).get();
    if (!show) return null;
    const rows = db.select().from(episodes).where(eq(episodes.feed, feed)).all();
    return { feed, from: show.from, states: new Map(rows.map((r) => [r.episode, r.state])) };
  });
}

/** Takes the token from Clerk's sign-in, once. Throws if it didn't work. */
export async function signInWith(token: string) {
  const account = await opened;
  if (!account) throw new Error("Sync couldn't be opened");
  await account.signInWith(token);
  Storage.removeItemSync(DEVICE);
}

/** The library stays on this device. */
export async function signOut() {
  const leaving = (await opened)?.signOut();
  Storage.removeItemSync(MERGED); // now, because telling the cloud can take a while
  await leaving;
}

/** Throws if the cloud couldn't be reached. */
export async function signOutOthers() {
  await (await opened)?.signOutOthers();
}

/** Erases the account everywhere else; the library stays on this device. Throws if it couldn't. */
export async function deleteAccount() {
  await (await opened)?.deleteAccount();
  Storage.removeItemSync(MERGED);
}

export const isSignedIn = () => !!account?.state().signedIn;

const FAILED: SyncState = { signedIn: false, user: null, email: null, status: "failed", waiting: 0 };

/** Null while opening, and in a build without a cloud. */
export function useAccount(): SyncState | null {
  const [state, setState] = useState(() => account?.state() ?? null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    opened.then((a) => {
      if (gone) return;
      if (!a) return setState(cloud && clerkKey ? FAILED : null);
      const show = () => setState(a.state());
      show();
      stop = a.subscribe(show);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return state;
}
