import DownloadButton from "@/components/DownloadButton";
import { Pressable } from "@/components/Pressable";
import ProgressBar from "@/components/ProgressBar";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { db } from "@/db/db";
import { useEpisodes } from "@/db/hooks/episodes";
import { episodes as episodesTable, podcasts } from "@/db/schema";
import { Share } from "react-native";
import {
  convertItemsToTracks,
  convertItunesDuraitonToSeconds,
} from "@/services/audio/convertEpisodesToTracks";
import { stripHtml } from "@/utils/html";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useGlobalSearchParams, useNavigation, router } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, TextInput, View } from "react-native";
import { useActionSheet } from "@/context/ActionSheetContext";
import TrackPlayer from "react-native-track-player";
import { getId } from "@/utils/getId";
import { dismissEpisodesOlderThan, removePodcast } from "@/api/podcasts";
import { useSettings } from "@/hooks/useSettings";
import { usePodcastNotifications } from "@/hooks/usePodcastNotifications";
import { setPodcastFolder } from "@/api/folders";

type Episode = typeof episodesTable.$inferSelect;

type EpisodeItemProps = {
  item: Episode;
  onPress: (id: number) => void;
  onAddToQueue: (id: number) => void;
  onCaughtUp: (id: number) => void;
  onAddToQueueInfo: () => void;
  onPlayInfo: () => void;
  onLongPressCard: () => void;
  onShare: (id: number) => void;
};

const EpisodeItem = memo(function EpisodeItem({
  item,
  onPress,
  onAddToQueue,
  onCaughtUp,
  onAddToQueueInfo,
  onPlayInfo,
  onLongPressCard,
  onShare,
}: EpisodeItemProps) {
  const description = stripHtml(item.description ?? "<div></div>");
  const dateStr = new Date(item.created ?? 0).toLocaleDateString();
  const duration = item.itunes_duration ?? "";

  return (
    <Pressable
      onPress={() => onPress(item.id)}
      onLongPress={onLongPressCard}
      className="bg-slate-800 rounded-2xl overflow-hidden"
    >
      <View className="p-4">
        <Text type="title" numberOfLines={2}>
          {item.title}
        </Text>
        {!!description && (
          <Text type="body" className="mt-2" numberOfLines={2}>
            {description}
          </Text>
        )}
        <View className="flex-row items-center mt-3">
          <Text type="subtitle">
            {dateStr}{duration ? ` · ${duration}` : ""}
          </Text>
          <View className="flex-1" />
          <View className="flex-row items-center gap-2">
            <DownloadButton uri={item.enclosures?.[0]?.url ?? ""} id={item.id} />
            <Pressable
              onPress={() => onShare(item.id)}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center"
            >
              <TabBarIcon name="share-outline" color="#9ca3af" size={14} />
            </Pressable>
            <Pressable
              onPress={() => onAddToQueue(item.id)}
              onLongPress={onAddToQueueInfo}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center"
            >
              <TabBarIcon name="add" color="#9ca3af" size={14} />
            </Pressable>
            <Pressable
              onPress={() => onPress(item.id)}
              onLongPress={onPlayInfo}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-green-500 items-center justify-center"
            >
              <TabBarIcon name="play" color="black" size={14} />
            </Pressable>
          </View>
        </View>
      </View>
      {!!item.progress && (
        <ProgressBar
          progress={item.progress}
          duration={convertItunesDuraitonToSeconds(item.itunes_duration ?? "00")}
        />
      )}
    </Pressable>
  );
});

const keyExtractor = (item: Episode) => item.episodeId ?? String(item.id);

export default function Podcast() {
  const navigation = useNavigation();
  const { id } = useGlobalSearchParams();
  const { show } = useActionSheet();
  const { settings } = useSettings();
  const [episodeLimit, setEpisodeLimit] = useState(settings.episodesPerPodcast);
  const [showAll, setShowAll] = useState(false);
  const feedUrl = podcast?.feedUrl ?? "";
  const { enabled: notificationsEnabled, toggle: toggleNotifications } = usePodcastNotifications(feedUrl);

  const { data: allPodcastsForFolders } = useLiveQuery(
    db.select({ folder: podcasts.folder }).from(podcasts),
  );
  const existingFolders = Array.from(
    new Set(allPodcastsForFolders.map((p) => p.folder).filter(Boolean) as string[]),
  ).sort();

  const onAssignFolder = useCallback(() => {
    const podcastId = getId(id);
    const actions = [
      ...existingFolders.map((name) => ({
        label: name,
        onPress: () => setPodcastFolder(podcastId, name),
      })),
      {
        label: "New folder…",
        onPress: () => {
          Alert.prompt(
            "New folder",
            "Enter folder name",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Create",
                onPress: (value) => {
                  const name = value?.trim();
                  if (name) setPodcastFolder(podcastId, name);
                },
              },
            ],
            "plain-text",
          );
        },
      },
      ...(podcast?.folder
        ? [{ label: "Remove from folder", onPress: () => setPodcastFolder(podcastId, null), destructive: true }]
        : []),
      { label: "Cancel", cancel: true },
    ];
    show({ title: podcast?.folder ? `In folder: ${podcast.folder}` : "Assign to folder", actions });
  }, [existingFolders, id, podcast?.folder, show]);
  const [catchingUp, setCatchingUp] = useState(false);
  const [search, setSearch] = useState("");
  const { data: allEpisodes, updatedAt } = useEpisodes(getId(id), episodeLimit);
  const filteredEpisodes = showAll
    ? allEpisodes
    : allEpisodes.filter((e) => !e.listened && !e.dismissed);
  const episodes = search.trim()
    ? filteredEpisodes.filter((e) =>
        e.title?.toLowerCase().includes(search.toLowerCase()),
      )
    : filteredEpisodes;
  const episodesLoading = updatedAt === undefined;
  const { data: podcastData } = useLiveQuery(
    db.select().from(podcasts).where(eq(podcasts.id, getId(id))),
  );
  const podcast = podcastData[0];

  const onRemove = useCallback(() => {
    Alert.alert(
      "Remove Podcast",
      "This will delete the podcast and all its episodes. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove Podcast",
          style: "destructive",
          onPress: async () => {
            await removePodcast(getId(id));
            router.replace("/(tabs)/home");
          },
        },
      ],
    );
  }, [id]);

  useEffect(() => {
    if (podcast) {
      navigation.setOptions({
        title: podcast.collectionName,
        headerTitleStyle: { fontSize: 14, color: "#fff" },
        headerRight: () => (
          <Pressable onPress={onRemove} hitSlop={12}>
            <TabBarIcon name="trash-outline" color="#9ca3af" size={20} />
          </Pressable>
        ),
      });
    }
  }, [podcast, onRemove]);

  const getTrackForEpisode = useCallback(
    async (episodeId: number) => {
      const episode = episodes.find((e) => e.id === episodeId);
      if (!episode) return null;
      const [pod] = await db
        .select()
        .from(podcasts)
        .where(eq(podcasts.id, episode.podcastId ?? -1));
      if (!pod) return null;
      const tracks = convertItemsToTracks([{ episodes: episode, podcasts: pod }]);
      return { tracks, episode };
    },
    [episodes],
  );

  const onPressItem = useCallback(
    async (episodeId: number) => {
      const result = await getTrackForEpisode(episodeId);
      if (!result) return;
      await TrackPlayer.reset();
      await TrackPlayer.add(result.tracks);
      if (result.episode.progress) {
        await TrackPlayer.seekTo(result.episode.progress);
      }
      await TrackPlayer.play();
    },
    [getTrackForEpisode],
  );

  const onAddToQueue = useCallback(
    async (episodeId: number) => {
      const result = await getTrackForEpisode(episodeId);
      if (!result) return;
      await TrackPlayer.add(result.tracks);
    },
    [getTrackForEpisode],
  );

  const onShareEpisode = useCallback((episodeId: number) => {
    const episode = episodes.find((e) => e.id === episodeId);
    if (!episode) return;
    const parts = [episode.title, episode.link].filter(Boolean);
    Share.share({ message: parts.join("\n") });
  }, [episodes]);

  const onCaughtUp = useCallback(
    async (episodeId: number) => {
      const episode = episodes.find((e) => e.id === episodeId);
      if (!episode) return;
      setCatchingUp(true);
      try {
        await dismissEpisodesOlderThan(getId(id), episode.created ?? 0);
      } finally {
        setCatchingUp(false);
      }
    },
    [episodes, id],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Episode>) => (
      <EpisodeItem
        item={item}
        onPress={onPressItem}
        onAddToQueue={onAddToQueue}
        onCaughtUp={onCaughtUp}
        onShare={onShareEpisode}
        onAddToQueueInfo={() =>
          show({ title: "Add to Queue", message: "Appends this episode to the end of your queue." })
        }
        onPlayInfo={() =>
          show({ title: "Play", message: "Starts playing this episode immediately." })
        }
        onLongPressCard={() =>
          show({
            title: "Mark as caught up",
            message: `Dismiss all episodes older than "${item.title}"?`,
            actions: [
              { label: "Mark as caught up", onPress: () => onCaughtUp(item.id) },
              { label: "Cancel", cancel: true },
            ],
          })
        }
      />
    ),
    [onPressItem, onAddToQueue, onCaughtUp, onShareEpisode, show],
  );

  if (!podcast) return null;

  return (
    <View className="flex-1 bg-slate-950">
      {catchingUp && (
        <View
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}
          className="items-center justify-center bg-black/40"
        >
          <View className="bg-slate-800 rounded-2xl px-6 py-4 gap-3 items-center">
            <ActivityIndicator color="white" />
            <Text type="subtitle">Marking as caught up…</Text>
          </View>
        </View>
      )}
      <FlashList
        keyExtractor={keyExtractor}
        data={episodes}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: 12 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListHeaderComponent={
          <View className="items-center py-6 gap-3">
            <Image
              source={{ uri: podcast.artworkUrl600 ?? "" }}
              className="w-36 h-36 rounded-2xl"
            />
            <View className="items-center gap-1">
              <Text type="heading" className="text-center" numberOfLines={2}>
                {podcast.collectionName}
              </Text>
              <Text type="subtitle" numberOfLines={1}>
                {podcast.artistName}
              </Text>
            </View>
            <View className="flex-row items-center gap-3">
              <Pressable
                onPress={() => setShowAll((v) => !v)}
                className="flex-row items-center gap-2 bg-slate-800 rounded-full px-4 py-2"
              >
                <TabBarIcon
                  name={showAll ? "eye-off-outline" : "eye-outline"}
                  color="#9ca3af"
                  size={16}
                />
                <Text type="subtitle">
                  {showAll ? "Hide listened" : "Show all"}
                </Text>
              </Pressable>
              {!!feedUrl && (
                <Pressable
                  onPress={toggleNotifications}
                  className="flex-row items-center gap-2 bg-slate-800 rounded-full px-4 py-2"
                >
                  <TabBarIcon
                    name={notificationsEnabled ? "notifications" : "notifications-off-outline"}
                    color={notificationsEnabled ? "#a5b4fc" : "#9ca3af"}
                    size={16}
                  />
                  <Text type="subtitle" className={notificationsEnabled ? "text-indigo-300" : ""}>
                    Notify
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={onAssignFolder}
                className="flex-row items-center gap-2 bg-slate-800 rounded-full px-4 py-2"
              >
                <TabBarIcon name="folder-outline" color="#9ca3af" size={16} />
                <Text type="subtitle" numberOfLines={1}>
                  {podcast.folder ?? "Folder"}
                </Text>
              </Pressable>
            </View>
            <View className="flex-row items-center bg-slate-800 rounded-2xl px-3 h-10 gap-2 w-full">
              <TabBarIcon name="search" color="#6b7280" size={16} />
              <TextInput
                placeholder="Search episodes…"
                placeholderTextColor="#6b7280"
                className="flex-1 text-white text-sm"
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {search.length > 0 && (
                <Pressable onPress={() => setSearch("")} hitSlop={8}>
                  <TabBarIcon name="close-circle" color="#6b7280" size={16} />
                </Pressable>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={() =>
          episodesLoading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-12 px-8">
              <Text type="subtitle" className="text-center">No episodes found</Text>
            </View>
          )
        }
        onEndReached={() => {
          if (episodes.length === episodeLimit) setEpisodeLimit((l) => l + 50);
        }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
