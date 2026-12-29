import { ActivityIndicator, Alert, ScrollView, TextInput, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { memo, useCallback, useState } from "react";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { Pressable } from "@/components/Pressable";
import { usePodcasts } from "@/db/hooks/podcasts";
import { useRefresh, Podcast } from "@/hooks/useRefresh";
import { confirmRemovePodcast } from "@/utils/confirmRemovePodcast";
import { requestNotificationPermission } from "@/services/notifications/episodeNotifications";
import { addPodcast } from "@/api/podcasts";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { router } from "expo-router";
import { useTopPodcasts } from "@/hooks/useTopPodcasts";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import PodcastCard from "@/components/PodcastCard";

const GENRES = [
  "True Crime",
  "News",
  "Comedy",
  "Science",
  "Technology",
  "History",
  "Business",
  "Health & Fitness",
  "Sports",
  "Music",
  "Education",
  "Fiction",
  "Society & Culture",
  "Kids & Family",
];

type PodcastItemProps = {
  item: Podcast;
  savedPodcast: Podcast | undefined;
  settingPodcast: Podcast | undefined;
  onPress: () => void;
  onToggleSave: () => void;
};

const PodcastItem = memo(function PodcastItem({
  item,
  savedPodcast,
  settingPodcast,
  onPress,
  onToggleSave,
}: PodcastItemProps) {
  return (
    <PodcastCard
      collectionName={item.collectionName}
      artistName={item.artistName}
      artworkUrl60={item.artworkUrl60}
      artworkUrl600={item.artworkUrl600}
      onPress={savedPodcast ? onPress : undefined}
      onToggleSave={onToggleSave}
      isSaved={!!savedPodcast}
      isSaving={settingPodcast === item}
    />
  );
});

export default function SearchScreen() {
  const [settingPodcast, setSettingPodcast] = useState<Podcast>();
  const [input, setInput] = useState("");
  const [searched, setSearched] = useState(false);
  const [resultCount, setResultCount] = useState(0);
  const [results, setResults] = useState<Podcast[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: savedPodcasts } = usePodcasts();
  const { refresh } = useRefresh();
  const { podcasts: topPodcasts, loading: topLoading } = useTopPodcasts();
  const {
    searches: recentSearches,
    addSearch,
    removeSearch,
  } = useRecentSearches();

  const search = useCallback(
    async (term?: string) => {
      const query = term ?? input;
      if (!query.trim()) return;
      if (term) setInput(term);
      setLoading(true);
      setError(null);
      try {
        const uri = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=podcast`;
        const response = await fetch(uri);
        const data = await response.json();
        setSearched(true);
        setResultCount(data.resultCount);
        addSearch(query.trim());
        const uniquePodcasts = (data.results as Podcast[]).filter(
          (podcast, index, self) =>
            podcast.feedUrl &&
            index === self.findIndex((t) => t.feedUrl === podcast.feedUrl),
        );
        setResults(uniquePodcasts);
      } catch {
        setError("Search failed. Check your connection and try again.");
      } finally {
        setLoading(false);
      }
    },
    [input, addSearch],
  );

  const clearSearch = useCallback(() => {
    setSearched(false);
    setResults([]);
    setInput("");
    setError(null);
  }, []);

  const addPodcastToLibrary = useCallback(
    async (podcast: Podcast) => {
      setSettingPodcast(podcast);
      try {
        const inserted = addPodcast(podcast);
        if (!inserted) return;
        const failed = await refresh([inserted]);
        if (failed.length) {
          Alert.alert(
            "No episodes yet",
            `${podcast.collectionName} is in your library, but its episodes couldn't be loaded. Pull down in Library to try again.`,
          );
        } else {
          await requestNotificationPermission();
        }
      } finally {
        setSettingPodcast(undefined);
      }
    },
    [refresh],
  );

  const { top } = useSafeAreaInsets();

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Podcast>) => {
      const savedPodcast = savedPodcasts.find(
        (p) => p.feedUrl === item.feedUrl,
      );
      return (
        <PodcastItem
          item={item}
          savedPodcast={savedPodcast}
          settingPodcast={settingPodcast}
          onPress={() =>
            savedPodcast
              ? router.navigate(`/podcast/${savedPodcast.id}`)
              : undefined
          }
          onToggleSave={() =>
            savedPodcast
              ? confirmRemovePodcast(savedPodcast.id)
              : addPodcastToLibrary(item)
          }
        />
      );
    },
    [
      savedPodcasts,
      settingPodcast,
      addPodcastToLibrary,
    ],
  );

  const discoverHeader = (
    <>
      {recentSearches.length > 0 && (
        <View className="pt-4 pb-2">
          <Text type="subtitle" className="mb-2">
            Recent searches
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2 pr-3">
              {recentSearches.map((term) => (
                <View
                  key={term}
                  className="flex-row items-center bg-slate-700 rounded-full pl-4 pr-3 py-2 gap-2"
                >
                  <Pressable onPress={() => search(term)}>
                    <Text type="body" className="text-white">
                      {term}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => removeSearch(term)} hitSlop={8}>
                    <TabBarIcon name="close" color="#9ca3af" size={12} />
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      )}
      <View className="pt-4 pb-2">
        <Text type="subtitle" className="mb-2">
          Browse by genre
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2 pr-3">
            {GENRES.map((genre) => (
              <Pressable
                key={genre}
                onPress={() => search(genre)}
                className="bg-slate-700 rounded-full px-4 py-2"
              >
                <Text type="body" className="text-white">
                  {genre}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
      <View className="pt-4 pb-2">
        <Text type="subtitle">Top podcasts</Text>
      </View>
    </>
  );

  return (
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      {settingPodcast && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 10,
          }}
          className="items-center justify-center bg-black/40"
        >
          <View className="bg-slate-800 rounded-2xl px-6 py-4 gap-3 items-center">
            <ActivityIndicator color="white" />
            <Text type="subtitle">
              Fetching episodes…
            </Text>
          </View>
        </View>
      )}
      {/* Search bar */}
      <View className="px-4 pt-4 pb-3 gap-3">
        <Text type="heading">Search</Text>
        <View className="flex-row items-center bg-slate-800 rounded-2xl px-4 h-12 gap-3">
          <TabBarIcon name="search" color="#6b7280" size={18} />
          <TextInput
            placeholder="Podcasts, episodes, topics…"
            placeholderTextColor="#6b7280"
            className="flex-1 text-white text-[16px] h-12 p-0"
            onChangeText={setInput}
            value={input}
            returnKeyType="search"
            onSubmitEditing={() => search()}
          />
          {input.length > 0 && (
            <Pressable onPress={clearSearch} hitSlop={8}>
              <TabBarIcon name="close-circle" color="#6b7280" size={18} />
            </Pressable>
          )}
          <Pressable
            onPress={() => search()}
            className="bg-green-500 rounded-xl px-3 h-8 items-center justify-center"
          >
            {loading ? (
              <ActivityIndicator color="black" size="small" />
            ) : (
              <Text className="text-black font-semibold text-sm">Go</Text>
            )}
          </Pressable>
        </View>
        {error && <Text className="text-red-400 text-sm">{error}</Text>}
        {searched && !error && (
          <View className="flex-row items-center justify-between">
            {resultCount > 0 && (
              <Text type="subtitle">
                {resultCount} results for "{input}"
              </Text>
            )}
            <Pressable onPress={clearSearch} hitSlop={8}>
              <Text className="text-green-500 text-sm">← Discover</Text>
            </Pressable>
          </View>
        )}
      </View>

      <FlashList
        extraData={[savedPodcasts, settingPodcast]}
        contentContainerStyle={{ paddingHorizontal: 12 }}
        keyExtractor={(item) => item.feedUrl ?? ""}
        data={searched ? results : topPodcasts}
        renderItem={renderItem}
        ListHeaderComponent={!searched ? discoverHeader : undefined}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListEmptyComponent={() => {
          if (searched && !loading) {
            return (
              <Text type="subtitle" className="text-center mt-8">
                No results found
              </Text>
            );
          }
          if (!searched && topLoading) {
            return <ActivityIndicator className="mt-8" color="white" />;
          }
          return null;
        }}
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
