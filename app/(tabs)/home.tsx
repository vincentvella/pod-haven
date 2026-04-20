import { ActivityIndicator, Image, RefreshControl } from "react-native";
import { View } from "react-native";
import { usePodcasts } from "@/db/hooks/podcasts";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { Pressable } from "@/components/Pressable";
import { memo, useCallback, useEffect, useRef } from "react";
import { router } from "expo-router";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRefresh } from "@/hooks/useRefresh";
import { podcasts } from "@/db/schema";

type Podcast = typeof podcasts.$inferSelect;

const PodcastItem = memo(function PodcastItem({ item }: { item: Podcast }) {
  return (
    <Pressable
      className="bg-slate-800 rounded-xl m-4 p-4"
      onPress={() => router.navigate(`/podcast/${item.id}`)}
    >
      <View className="flex-row">
        {item.artworkUrl60 && (
          <Image
            source={{ uri: item.artworkUrl600 ?? "" }}
            className="w-20 h-20 rounded-xl"
          />
        )}
        <View className="flex-1 ml-5">
          <Text type="title" className="pt-2 text-xl" numberOfLines={2}>
            {item.collectionName}
          </Text>
        </View>
        <TabBarIcon
          name="caret-forward-sharp"
          color="white"
          style={{ alignSelf: "center", padding: 4 }}
        />
      </View>
    </Pressable>
  );
});

const Separator = () => <View className="h-2" />;
const keyExtractor = (item: Podcast) => item.feedUrl ?? "";

export default function HomeScreen() {
  const { top } = useSafeAreaInsets();
  const { data: savedPodcasts, updatedAt } = usePodcasts();
  const loading = updatedAt === undefined;
  const { refresh, status } = useRefresh();
  const hasFetchedOnMount = useRef(false);

  useEffect(() => {
    if (hasFetchedOnMount.current || updatedAt === undefined) return;
    hasFetchedOnMount.current = true;
    if (savedPodcasts?.length) refresh();
  }, [updatedAt]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Podcast>) => <PodcastItem item={item} />,
    [],
  );

  return (
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      <FlashList
        keyExtractor={keyExtractor}
        data={savedPodcasts}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={status !== "idle"}
            onRefresh={refresh}
            tintColor="#fff"
          />
        }
        ListHeaderComponent={
          <View className="bg-gray-950 px-4">
            <Text type="title">Your Library</Text>
          </View>
        }
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={() =>
          loading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-12 px-8 gap-4">
              <Text type="title" className="text-center">
                Your library is empty
              </Text>
              <Text className="text-center text-gray-400">
                Search for a podcast to get started
              </Text>
              <Pressable
                className="bg-green-500 rounded-full px-6 py-3 mt-2"
                onPress={() => router.navigate("/(tabs)/search")}
              >
                <Text type="subtitle">Find Podcasts</Text>
              </Pressable>
            </View>
          )
        }
      />
    </View>
  );
}
