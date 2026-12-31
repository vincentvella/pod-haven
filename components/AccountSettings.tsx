import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import type { SyncState } from "tidesync/expo";
import { deleteAccount, signOut, signOutOthers } from "@/sync/account";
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
      return waiting ? `Offline. ${unsent} will be sent when you're connected` : "Offline. Updates when you're connected";
    case "outdated":
      return "Update Podpocket to keep your devices the same";
    case "signed-out":
      return "You've been signed out. Sign in again to keep your devices the same";
    case "failed":
      return "Your account couldn't be opened. Your podcasts are safe on this device. Close Podpocket and open it again to retry";
    default:
      return status satisfies never;
  }
}

export function AccountSettings({ account }: { account: SyncState }) {
  const [busy, setBusy] = useState<"others" | "delete" | null>(null);

  const onSignIn = () => router.push("/sign-in");

  const onSignOut = () => {
    Alert.alert(
      "Sign out?",
      account.waiting
        ? "Your podcasts stay on this device. Some changes haven't reached your other devices yet, and won't until you sign in again."
        : "Your podcasts stay on this device, and no longer update your others.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out", onPress: () => { signOut(); } },
      ],
    );
  };

  const onSignOutOthers = () => {
    Alert.alert(
      "Sign out other devices?",
      "This signs out every other device that uses your account. The podcasts on each one stay there.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out others",
          onPress: async () => {
            setBusy("others");
            try {
              await signOutOthers();
              Alert.alert("Your other devices are signed out");
            } catch {
              Alert.alert("Your other devices may still be signed in", "Check your connection and try again.");
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  const onDelete = () => {
    Alert.alert(
      "Delete your account?",
      `This erases ${account.email ? `the account for ${account.email}` : "your account"} and everything saved to it, and signs out your other devices. The podcasts on each device stay there. It cannot be undone.`,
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
              Alert.alert("Your account wasn't deleted", "Nothing has changed. Check your connection and try again. If you're online, the problem is on our side, so try again later.");
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  if (!account.signedIn && account.status === "failed") return <Text type="subtitle">{describe(account)}</Text>;
  if (!account.signedIn) {
    return (
      <>
        <Text type="subtitle">
          Sign in to keep your podcasts, queue, bookmarks and place in each episode the same on all your
          devices. What's on this device is added to your account. Podpocket works without it too
        </Text>
        <Button label="Sign in" kind="primary" onPress={onSignIn} />
      </>
    );
  }
  return (
    <>
      {account.email && <Text>Signed in as {account.email}</Text>}
      <Text type="subtitle" accessibilityLiveRegion="polite">{describe(account)}</Text>
      {account.status === "signed-out" && (
        <Button label="Sign in again" kind="primary" onPress={onSignIn} />
      )}
      <Button label="Sign out" onPress={onSignOut} />
      {account.status !== "signed-out" && (
        <>
          <Button label="Sign out other devices" busy={busy === "others"} onPress={onSignOutOthers} />
          <Button label="Delete account" kind="danger" busy={busy === "delete"} onPress={onDelete} />
        </>
      )}
    </>
  );
}
