import { useState } from "react";
import { Alert } from "react-native";
import type { SyncState } from "tidesync/expo";
import { deleteAccount, signIn, signOut } from "@/sync/account";
import { Button } from "./Button";
import { Text } from "./Text";

function describe({ status, waiting }: SyncState) {
  const unsent = `${waiting} change${waiting === 1 ? "" : "s"}`;
  switch (status) {
    case "live":
      return waiting ? `Sending ${unsent}` : "Up to date";
    case "connecting":
      return "Connecting";
    case "offline":
      return waiting ? `Offline. ${unsent} will sync when you're connected` : "Offline. Syncs when you're connected";
    case "outdated":
      return "Update Podpocket to keep syncing";
    case "signed-out":
      return "Your sign-in has ended. Sign in again to keep syncing";
    case "failed":
      return "Sync has stopped. Your podcasts are safe on this device. Close Podpocket and open it again to retry";
    default:
      return status satisfies never;
  }
}

export function SyncSettings({ account }: { account: SyncState }) {
  const [busy, setBusy] = useState<"in" | "delete" | null>(null);

  const onSignIn = async () => {
    setBusy("in");
    try {
      await signIn();
    } catch {
      Alert.alert("Couldn't sign in", "Check your connection, then try again.");
    } finally {
      setBusy(null);
    }
  };

  const onSignOut = () => {
    Alert.alert(
      "Sign out?",
      account.waiting
        ? "Your podcasts stay on this device. Some changes haven't reached your other devices yet, and won't until you sign in again."
        : "Your podcasts stay on this device, and stop syncing with your others.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out", onPress: () => { signOut(); } },
      ],
    );
  };

  const onDelete = () => {
    Alert.alert(
      "Delete your account?",
      "This erases your account and everything synced to it, and signs out your other devices. The podcasts on each device stay there. It cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete account",
          style: "destructive",
          onPress: async () => {
            setBusy("delete");
            try {
              await deleteAccount();
            } catch {
              Alert.alert("Your account wasn't deleted", "Check your connection, then try again.");
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  if (!account.signedIn) {
    return (
      <>
        <Text type="subtitle">
          Sign in to keep your podcasts, queue, bookmarks and place in each episode the same on all your
          devices. What's on this device is added to your account. Podpocket works without it too
        </Text>
        <Button label="Sign in" kind="primary" busy={busy === "in"} onPress={onSignIn} />
      </>
    );
  }
  return (
    <>
      <Text type="subtitle" accessibilityLiveRegion="polite">{describe(account)}</Text>
      {account.status === "signed-out" && (
        <Button label="Sign in again" kind="primary" busy={busy === "in"} onPress={onSignIn} />
      )}
      <Button label="Sign out" onPress={onSignOut} />
      {account.status !== "signed-out" && (
        <Button label="Delete account" kind="danger" busy={busy === "delete"} onPress={onDelete} />
      )}
    </>
  );
}
