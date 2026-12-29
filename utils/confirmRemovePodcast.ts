import { Alert } from "react-native";
import { removePodcast } from "@/api/podcasts";

export function confirmRemovePodcast(podcastId: number, onRemoved?: () => void) {
  Alert.alert(
    "Remove Podcast",
    "This deletes the podcast and its episodes, along with your place in them, your bookmarks and any downloads. It cannot be undone.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove Podcast",
        style: "destructive",
        onPress: () => {
          removePodcast(podcastId);
          onRemoved?.();
        },
      },
    ],
  );
}
