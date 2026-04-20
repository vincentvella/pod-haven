import { ActivityIndicator, Alert, Image, TextInput, View } from "react-native";
import { db } from "@/db/db";
import { podcasts as podcastTable } from "@/db/schema";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fragment, useState } from "react";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { Pressable } from "@/components/Pressable";
import { eq } from "drizzle-orm";
import { usePodcasts } from "@/db/hooks/podcasts";
import { useRefresh } from "@/hooks/useRefresh";
import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";

export type Podcast = typeof podcastTable.$inferSelect;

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

  const search = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const uri = `https://itunes.apple.com/search?term=${encodeURIComponent(input)}&entity=podcast`;
      const response = await fetch(uri);
      const data = await response.json();
      setSearched(true);
      setResultCount(data.resultCount);
      const uniquePodcasts = (data.results as Podcast[]).filter(
        (podcast, index, self) =>
          index === self.findIndex((t) => t.feedUrl === podcast.feedUrl),
      );
      setResults(uniquePodcasts);
    } catch (e) {
      setError("Search failed. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const addPodcastToLibrary = async (podcast: Podcast) => {
    setSettingPodcast(podcast);
    const [inserted] = await db.insert(podcastTable).values(podcast).returning();
    setSettingPodcast(undefined);
    if (inserted) refresh([inserted]);
  };

  const removePodcastFromLibrary = async (podcast: Podcast) => {
    await db
      .delete(podcastTable)
      .where(eq(podcastTable.feedUrl, podcast.feedUrl ?? ""));
  };

  const { top } = useSafeAreaInsets();

  return (
    <View className={`flex-1 bg-slate-950`} style={{ paddingTop: top }}>
      <View className="bg-gray-950 p-2">
        <Text type="title">Search</Text>
        <View className="h-16">
          <View className="flex-row">
            <View className="bg-slate-200 rounded-l-xl p-4">
              <TabBarIcon name="search" style={{ alignSelf: "center" }} />
            </View>
            <TextInput
              placeholder="Search"
              className="flex-1 bg-slate-200 text-slate-800 text-3xl py-4 z-0 rounded-r-xl pr-20"
              onChangeText={setInput}
              value={input}
              returnKeyType="search"
              onSubmitEditing={search}
            />
          </View>
          <Pressable
            onPress={search}
            activeScale={0.9}
            className="w-20 h-16 bg-green-500 rounded-r-xl p-4 position-absolute -top-16 self-end"
          >
            {loading ? (
              <ActivityIndicator color="black" style={{ alignSelf: "center" }} />
            ) : (
              <TabBarIcon
                name="checkmark-sharp"
                style={{ alignSelf: "center" }}
              />
            )}
          </Pressable>
        </View>
        {error && (
          <Text className="text-red-400 pb-2">{error}</Text>
        )}
        {searched && resultCount !== 0 && !error && (
          <View className="flex-row pb-2">
            <Text>Showing {resultCount} results</Text>
          </View>
        )}
      </View>
      <FlashList
        extraData={savedPodcasts}
        contentContainerStyle={{ paddingHorizontal: 7 }}
        keyExtractor={(item) => item.feedUrl ?? ""}
        data={results}
        renderItem={({ item }) => {
          const savedPodcast = savedPodcasts.find(
            (podcast) => podcast.feedUrl === item.feedUrl,
          );
          return (
            <Fragment>
              <Pressable
                key={item.feedUrl}
                className="bg-slate-800 rounded-xl p-4"
                onPress={() =>
                  savedPodcast
                    ? router.navigate(`/podcast/${savedPodcast.id}`)
                    : undefined
                }
              >
                <View className="flex-row">
                  {item.artworkUrl60 && (
                    <Image
                      source={{ uri: item.artworkUrl60 }}
                      className="w-20 h-20 rounded-xl"
                    />
                  )}
                  <View className="flex-1 ml-5">
                    <Text
                      type="title"
                      className="pt-2 text-2xl"
                      numberOfLines={2}
                    >
                      {item.collectionName}
                    </Text>
                    <Text type="subtitle" className="mt-1" numberOfLines={1}>
                      {item.artistName}
                    </Text>
                  </View>
                </View>
                <Pressable
                  disabled={settingPodcast === item}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  onPress={() => {
                    savedPodcast
                      ? removePodcastFromLibrary(item)
                      : addPodcastToLibrary(item);
                  }}
                  className="bg-green-500 rounded-full p-4 self-end"
                >
                  {!!savedPodcast && (
                    <TabBarIcon
                      name="checkmark-sharp"
                      style={{ alignSelf: "center" }}
                    />
                  )}
                  {!savedPodcast &&
                    (settingPodcast === item ? (
                      <ActivityIndicator color="black" />
                    ) : (
                      <TabBarIcon name="add" style={{ alignSelf: "center" }} />
                    ))}
                </Pressable>
              </Pressable>
            </Fragment>
          );
        }}
        ItemSeparatorComponent={() => <View className="h-2" />}
        ListEmptyComponent={() =>
          searched && !loading ? (
            <Text className="text-center mt-8 text-gray-400">
              No results found
            </Text>
          ) : null
        }
      />
    </View>
  );
}
