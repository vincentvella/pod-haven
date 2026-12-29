import { Alert } from "react-native";
import { removePodcast } from "@/api/podcasts";
import { isSignedIn } from "@/sync/account";

export function confirmRemovePodcast(podcastId: number, onRemoved?: () => void) {
  Alert.alert(
    "Remove this podcast?",
    `This deletes the podcast and its episodes${isSignedIn() ? " from all your synced devices" : ""}, along with your place in them, your bookmarks and any downloads. It cannot be undone.`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          removePodcast(podcastId);
          onRemoved?.();
        },
      },
    ],
  );
}
