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

  const progressString = `${currentPodcastIndex + 1}/${totalRefreshingPodcasts}`;

  return (
    <>
      <Pressable
        className="bg-green-500 rounded-full p-2 mx-12 items-center mb-2"
        onPress={() => refresh()}
      >
        <View className="flex-row justify-center items-center">
          <TabBarIcon
            name="refresh"
            style={{ alignSelf: "center" }}
            size={18}
          />
          <Text
            type="subtitle"
            className="text-xl self-center dark:color-black"
          >
            Refresh
          </Text>
        </View>
      </Pressable>
      {status === "discovering" && (
        <View className="flex-row items-center justify-center">
          <Text
            type="subtitle"
            className="text-md self-center dark:color-gray-500"
          >
            {progressString} {currentPodcast?.collectionName ?? ""}: Discovering
            episodes
          </Text>
        </View>
      )}
      {status === "discovered" && (
        <View className="flex-row items-center justify-center">
          <Text
            type="subtitle"
            className="text-md self-center dark:color-gray-500"
          >
            {progressString} {currentPodcast?.collectionName ?? ""}: Found{" "}
            {foundEpisodes} episodes
          </Text>
        </View>
      )}
      {status === "saving" && (
        <View className="flex-row items-center justify-center">
          <Text
            type="subtitle"
            className="text-md self-center dark:color-gray-500"
          >
            {progressString} {currentPodcast?.collectionName ?? ""}: Saving{" "}
            {savingEpisodes} episodes
          </Text>
        </View>
      )}
      {status === "idle" && (
        <View className="flex-row items-center justify-center h-9" />
      )}
      {error && (
        <View className="flex-row items-center justify-center">
          <Text
            type="subtitle"
            className="text-md self-center dark:color-red-500"
          >
            Error: {error.message}
          </Text>
        </View>
      )}
    </>
  );
}
