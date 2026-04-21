import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const FOLDER_ALL = "__all__";
const FOLDER_NONE = "__none__";

export default function HomeScreen() {
  const { top } = useSafeAreaInsets();
  const { data: savedPodcasts, updatedAt } = usePodcasts();
  const loading = updatedAt === undefined;
  const { refresh, status } = useRefresh();
  const hasFetchedOnMount = useRef(false);
  const [filter, setFilter] = useState<string>(FOLDER_ALL);

  useEffect(() => {
    if (hasFetchedOnMount.current || updatedAt === undefined) return;
    hasFetchedOnMount.current = true;
    if (savedPodcasts?.length) refresh();
  }, [updatedAt]);

  const folders = useMemo(() => {
    const set = new Set<string>();
    savedPodcasts?.forEach((p) => p.folder && set.add(p.folder));
    return Array.from(set).sort();
  }, [savedPodcasts]);

  const filtered = useMemo(() => {
    if (!savedPodcasts) return [];
    if (filter === FOLDER_ALL) return savedPodcasts;
    if (filter === FOLDER_NONE) return savedPodcasts.filter((p) => !p.folder);
    return savedPodcasts.filter((p) => p.folder === filter);
  }, [savedPodcasts, filter]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Podcast>) => <PodcastItem item={item} />,
    [],
  );

  const FolderChip = ({ value, label }: { value: string; label: string }) => {
    const active = filter === value;
    return (
      <Pressable
        onPress={() => setFilter(value)}
        className={`rounded-full px-3 py-1.5 ${active ? "bg-green-500" : "bg-slate-800"}`}
      >
        <Text className={`text-xs font-semibold ${active ? "text-black" : "text-gray-300"}`}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      <FlashList
        keyExtractor={keyExtractor}
        data={filtered}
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
          <View className="pt-4 pb-2 gap-3">
            <Text type="heading">Your Library</Text>
            {folders.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                <FolderChip value={FOLDER_ALL} label="All" />
                {folders.map((f) => (
                  <FolderChip key={f} value={f} label={f} />
                ))}
                <FolderChip value={FOLDER_NONE} label="Uncategorized" />
              </ScrollView>
            )}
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
