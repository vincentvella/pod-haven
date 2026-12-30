import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addPodcast } from "@/api/podcasts";
import { analytics } from "@/services/analytics/analytics";
import { ApplePodcastsBadge } from "@/components/ApplePodcastsBadge";
import { Artwork } from "@/components/Artwork";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { IconButton } from "@/components/IconButton";
import { Pressable } from "@/components/Pressable";
import { SearchField } from "@/components/SearchField";
import { Text } from "@/components/Text";
import { usePodcasts } from "@/db/hooks/podcasts";
import { usePagePadding } from "@/hooks/usePagePadding";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { type Podcast, useRefresh } from "@/hooks/useRefresh";
import { useTopPodcasts } from "@/hooks/useTopPodcasts";
import { requestNotificationPermission } from "@/services/notifications/episodeNotifications";
import { useColors } from "@/services/theme/useColors";
import { confirmRemovePodcast } from "@/utils/confirmRemovePodcast";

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

type PodcastRowProps = {
  podcast: Podcast;
  savedId: number | undefined;
  adding: boolean;
  onAdd: () => void;
};

function PodcastRow({ podcast, savedId, adding, onAdd }: PodcastRowProps) {
  const colors = useColors();
  const name = podcast.collectionName;
  return (
    <View className="flex-row items-center gap-3 py-3">
      <View className="flex-1 gap-2">
        <Pressable
          disabled={savedId === undefined}
          onPress={() => router.navigate(`/podcast/${savedId}`)}
          accessibilityRole={savedId === undefined ? "text" : "button"}
          accessibilityLabel={[name, podcast.artistName].filter(Boolean).join(", ")}
          className="flex-row items-center gap-3"
        >
          <Artwork
            uri={podcast.artworkUrl600 ?? podcast.artworkUrl60}
            size={72}
            recyclingKey={podcast.feedUrl ?? undefined}
          />
          <View className="flex-1">
            <Text type="title" numberOfLines={2}>{name}</Text>
            <Text type="subtitle" numberOfLines={1}>{podcast.artistName}</Text>
          </View>
        </Pressable>
        {/* In line with the name, past the artwork */}
        <View className="flex-row pl-[84px]">
          <ApplePodcastsBadge url={podcast.trackViewUrl ?? podcast.collectionViewUrl} show={name} />
        </View>
      </View>
      {adding ? (
        <View className="w-11 h-11 items-center justify-center" accessible accessibilityLabel={`Adding ${name}`}>
          <ActivityIndicator color={colors.faint} />
        </View>
      ) : savedId !== undefined ? (
        <IconButton
          icon="checkmark-circle"
          size={26}
          color={colors.moss}
          label={`Remove ${name} from library`}
          onPress={() => confirmRemovePodcast(savedId)}
        />
      ) : (
        <IconButton icon="add-circle-outline" size={26} label={`Add ${name} to library`} onPress={onAdd} />
      )}
    </View>
  );
}

export default function SearchScreen() {
  const [adding, setAdding] = useState<Podcast>();
  const [input, setInput] = useState("");
  const [results, setResults] = useState<Podcast[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const { data: saved } = usePodcasts();
  const { refresh } = useRefresh();
  const { podcasts: topPodcasts, loading: topLoading } = useTopPodcasts();
  const { searches: recent, addSearch, removeSearch } = useRecentSearches();
  const { top } = useSafeAreaInsets();
  const paddingHorizontal = usePagePadding();
  const colors = useColors();

  const search = useCallback(
    async (text: string) => {
      const term = text.trim();
      if (!term) return;
      setInput(term);
      setLoading(true);
      setError(false);
      try {
        const response = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=podcast`,
        );
        const found = ((await response.json()) as { results: Podcast[] }).results;
        setResults(
          found.filter((p, i) => p.feedUrl && i === found.findIndex((o) => o.feedUrl === p.feedUrl)),
        );
        addSearch(term);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [addSearch],
  );

  const clear = () => {
    setInput("");
    setResults(null);
    setError(false);
  };

  const addPodcastToLibrary = useCallback(
    async (podcast: Podcast) => {
      setAdding(podcast);
      try {
        const inserted = addPodcast(podcast);
        if (!inserted) return;
        analytics?.capture("podcast added", {});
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
        setAdding(undefined);
      }
    },
    [refresh],
  );

  const discover = (
    <>
      {recent.length > 0 && (
        <View className="pt-4 gap-2">
          <Text type="title" accessibilityRole="header">Recent searches</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8 }}
          >
            {recent.map((term) => (
              <View key={term} className="flex-row items-center">
                <Chip label={term} onPress={() => search(term)} />
                <IconButton icon="close" size={16} label={`Forget ${term}`} onPress={() => removeSearch(term)} />
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      <View className="pt-4 gap-2">
        <Text type="title" accessibilityRole="header">Genres</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 8 }}
        >
          {GENRES.map((genre) => <Chip key={genre} label={genre} onPress={() => search(genre)} />)}
        </ScrollView>
      </View>
      {topPodcasts.length > 0 && (
        <Text type="title" accessibilityRole="header" className="pt-6 pb-1">Popular in the US</Text>
      )}
    </>
  );

  return (
    <View className="flex-1 bg-page" style={{ paddingTop: top }}>
      <View className="pt-4 pb-2 gap-3" style={{ paddingHorizontal }}>
        <Text type="heading">Search</Text>
        <SearchField
          placeholder="Search podcasts"
          value={input}
          onChange={setInput}
          onClear={clear}
          onSubmit={() => search(input)}
        />
      </View>
      {error ? (
        <EmptyState title="Search didn't work" message="Check your connection, then try again">
          <Chip label="Try again" icon="refresh" onPress={() => search(input)} />
        </EmptyState>
      ) : loading ? (
        <ActivityIndicator className="mt-16" color={colors.faint} />
      ) : (
        <FlashList
          key={results ? "results" : "discover"}
          extraData={[saved, adding]}
          contentContainerStyle={{ paddingHorizontal, paddingBottom: 24 }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item.feedUrl ?? ""}
          data={results ?? topPodcasts}
          renderItem={({ item }) => (
            <PodcastRow
              podcast={item}
              savedId={saved.find((p) => p.feedUrl === item.feedUrl)?.id}
              adding={adding === item}
              onAdd={() => addPodcastToLibrary(item)}
            />
          )}
          ListHeaderComponent={results ? undefined : discover}
          ListEmptyComponent={
            results ? (
              <EmptyState title="No podcasts found" message="Try fewer words, or the name of the host" />
            ) : topLoading ? (
              <ActivityIndicator className="mt-8" color={colors.faint} />
            ) : null
          }
        />
      )}
    </View>
  );
}
