import { ActivityIndicator, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { memo, useCallback, useEffect, useRef } from "react";
import { router } from "expo-router";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRefresh } from "@/hooks/useRefresh";
import { usePodcasts } from "@/db/hooks/podcasts";
import { podcasts } from "@/db/schema";
import PodcastCard from "@/components/PodcastCard";

type Podcast = typeof podcasts.$inferSelect;

const PodcastItem = memo(function PodcastItem({ item }: { item: Podcast }) {
  return (
    <PodcastCard
      collectionName={item.collectionName}
      artistName={item.artistName}
      artworkUrl60={item.artworkUrl60}
      artworkUrl600={item.artworkUrl600}
      onPress={() => router.navigate(`/podcast/${item.id}`)}
    />
  );
});

const Separator = () => <View className="h-3" />;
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
        contentContainerStyle={{ paddingHorizontal: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={status !== "idle"}
            onRefresh={() => refresh()}
            tintColor="#fff"
          />
        }
        ListHeaderComponent={
          <View className="pt-4 pb-2">
            <Text type="heading">Your Library</Text>
          </View>
        }
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={() =>
          loading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-16 px-8 gap-4">
              <Text type="heading" className="text-center">
                Your library is empty
              </Text>
              <Text type="subtitle" className="text-center">
                Search for a podcast to get started
              </Text>
              <Pressable
                className="bg-green-500 rounded-full px-8 py-3 mt-2"
                onPress={() => router.navigate("/(tabs)/search")}
              >
                <Text className="text-black font-semibold">Find Podcasts</Text>
              </Pressable>
            </View>
          )
        }
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
