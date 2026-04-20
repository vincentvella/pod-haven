import { View } from "react-native";
import { Pressable } from "./Pressable";
import { TabBarIcon } from "./navigation/TabBarIcon";
import { Text } from "./Text";
import { useRefresh } from "@/hooks/useRefresh";

export function RefreshButton() {
  const {
    refresh,
    status,
    currentPodcast,
    currentPodcastIndex,
    totalRefreshingPodcasts,
    foundEpisodes,
    savingEpisodes,
    error,
  } = useRefresh();

  const isRefreshing = status !== "idle";
  const progressString = `${currentPodcastIndex + 1}/${totalRefreshingPodcasts}`;
  const podcastName = currentPodcast?.collectionName ?? "";

  let statusText = "";
  if (status === "discovering") statusText = `${progressString} ${podcastName}: Checking…`;
  else if (status === "discovered") statusText = `${progressString} ${podcastName}: Found ${foundEpisodes} episodes`;
  else if (status === "saving") statusText = `${progressString} ${podcastName}: Saving ${savingEpisodes} episodes`;

  return (
    <View className="gap-2">
      <Pressable
        className="bg-green-500 rounded-full py-3 flex-row items-center justify-center gap-2"
        onPress={() => refresh()}
      >
        <TabBarIcon name="refresh" color="black" size={16} />
        <Text className="text-black font-semibold">Refresh</Text>
      </Pressable>
      {isRefreshing && statusText ? (
        <Text type="subtitle" className="text-center" numberOfLines={1}>
          {statusText}
        </Text>
      ) : error ? (
        <Text type="subtitle" className="text-center text-red-400" numberOfLines={1}>
          {error.message}
        </Text>
      ) : null}
    </View>
  );
}
