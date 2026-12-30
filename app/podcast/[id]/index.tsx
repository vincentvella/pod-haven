import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Share, View } from "react-native";
import { router, useGlobalSearchParams, useNavigation } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { eq } from "drizzle-orm";
import { useLiveQuery } from "@/db/hooks/useLiveQuery";
import { useActiveTrack, useIsPlaying } from "react-native-track-player";
import { setPodcastFolder } from "@/api/folders";
import { dismissEpisodesOlderThan, setPlaceInShow } from "@/api/podcasts";
import { ApplePodcastsBadge } from "@/components/ApplePodcastsBadge";
import { Artwork } from "@/components/Artwork";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { EpisodeRow } from "@/components/EpisodeRow";
import { IconButton } from "@/components/IconButton";
import { SearchField } from "@/components/SearchField";
import { Segments } from "@/components/Segments";
import { Text } from "@/components/Text";
import { useActionSheet } from "@/context/ActionSheetContext";
import { db } from "@/db/db";
import { useEpisodes } from "@/db/hooks/episodes";
import { episodes as episodesTable, podcasts } from "@/db/schema";
import { usePagePadding } from "@/hooks/usePagePadding";
import { usePodcastNotifications } from "@/hooks/usePodcastNotifications";
import { MiniPlayer } from "@/services/audio/MiniPlayer";
import { addToUpNext, playEpisodes } from "@/services/audio/play";
import { addToQueue, dismissEpisode, markEpisodeAsListened } from "@/services/audio/progressHandlers";
import { useColors } from "@/services/theme/useColors";
import { confirmRemovePodcast } from "@/utils/confirmRemovePodcast";
import { getId } from "@/utils/getId";

type Episode = typeof episodesTable.$inferSelect;
const FILTERS = ["All", "Unheard"] as const;

export default function PodcastScreen() {
  const navigation = useNavigation();
  const { id } = useGlobalSearchParams();
  const { show } = useActionSheet();
  const colors = useColors();
  const paddingHorizontal = usePagePadding();
  const [limit, setLimit] = useState(50);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [search, setSearch] = useState("");
  const [placing, setPlacing] = useState(false);
  const activeId = useActiveTrack()?.id;
  const { playing } = useIsPlaying();

  const { data: podcastData } = useLiveQuery(
    db.select().from(podcasts).where(eq(podcasts.id, getId(id))),
    [id],
  );
  const podcast = podcastData[0];
  const { enabled: notify, toggle: toggleNotify } = usePodcastNotifications(podcast?.feedUrl ?? "");
  const { data: episodes, updatedAt } = useEpisodes(getId(id), limit, filter === "Unheard", search.trim());

  const { data: folderRows } = useLiveQuery(db.select({ folder: podcasts.folder }).from(podcasts));
  const existingFolders = [...new Set(folderRows.flatMap((p) => p.folder ?? []))].sort();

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
            undefined,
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
    ];
    show({ title: "Folder", message: podcast?.folder ? `In ${podcast.folder}` : undefined, actions });
  }, [existingFolders, id, podcast?.folder, show]);
  const onRemove = useCallback(() => {
    confirmRemovePodcast(getId(id), () => router.replace("/(tabs)/home"));
  }, [id]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => <IconButton icon="trash-outline" label="Remove podcast" onPress={onRemove} />,
    });
  }, [navigation, onRemove]);

  if (!podcast) return <View className="flex-1 bg-page" />;

  const onMore = (episode: Episode) => {
    const queued = !episode.dismissed && !episode.listened;
    show({
      title: episode.title ?? "Episode",
      actions: [
        queued
          ? { label: "Remove from queue", onPress: () => dismissEpisode(episode.id) }
          : {
              label: "Add to queue",
              onPress: async () => {
                await addToQueue(episode.id);
                if (activeId) await addToUpNext({ episodes: episode, podcasts: podcast });
              },
            },
        ...(episode.listened
          ? []
          : [{ label: "Mark as listened", onPress: () => markEpisodeAsListened(episode.id) }]),
        {
          label: "Take older episodes out of the queue",
          onPress: () => dismissEpisodesOlderThan(podcast.id, episode.created ?? 0),
        },
        {
          label: "Share",
          onPress: () => {
            Share.share({ message: [episode.title, episode.link].filter(Boolean).join("\n") });
          },
        },
      ],
    });
  };

  const onPlace = (last: Episode | null) => {
    Alert.alert(
      last ? "Is this the last one you heard?" : "Start from the beginning?",
      last
        ? `“${last.title ?? "This episode"}” and everything older will be marked as listened. Newer episodes go in your queue.`
        : "Every episode you haven't finished goes in your queue.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: last ? "Yes" : "Add them all",
          onPress: () => {
            setPlaceInShow(podcast.id, last);
            setPlacing(false);
          },
        },
      ],
    );
  };

  return (
    <View className="flex-1 bg-page">
      <FlashList
        maintainVisibleContentPosition={{ disabled: true }}
        keyExtractor={(item) => String(item.id)}
        data={episodes}
        extraData={[activeId, playing, placing]}
        contentContainerStyle={{ paddingHorizontal, paddingBottom: 24 }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const current = String(item.id) === activeId;
          return (
            <EpisodeRow
              episode={item}
              note={item.listened ? "Listened" : item.dismissed ? undefined : "In queue"}
              listened={!!item.listened}
              hint={placing ? "Marks this and older episodes as listened" : undefined}
              current={current}
              playing={current && !!playing}
              onPress={() =>
                placing ? onPlace(item)
                  : current ? router.navigate("/player") : playEpisodes([{ episodes: item, podcasts: podcast }])
              }
              onMore={() => onMore(item)}
            />
          );
        }}
        ListHeaderComponent={
          <View className="items-center gap-4 pt-2 pb-2">
            <Artwork uri={podcast.artworkUrl600 ?? podcast.artworkUrl60} size={200} />
            <View className="gap-1">
              <Text type="heading" className="text-center text-2xl">{podcast.collectionName}</Text>
              {!!podcast.artistName && <Text className="text-center">{podcast.artistName}</Text>}
            </View>
            <ApplePodcastsBadge url={podcast.trackViewUrl ?? podcast.collectionViewUrl} show={podcast.collectionName} height={36} />
            <View className="flex-row flex-wrap justify-center gap-2">
              {!!podcast.feedUrl && (
                <Chip
                  label={notify ? "Notifying" : "Notify me"}
                  icon={notify ? "notifications" : "notifications-outline"}
                  accessibilityLabel={notify ? "Notifications on" : "Notify me about new episodes"}
                  onPress={toggleNotify}
                />
              )}
              {!placing && (
                <Chip
                  label="Where were you?"
                  icon="flag-outline"
                  onPress={() => {
                    setFilter("All");
                    setPlacing(true);
                  }}
                />
              )}
              <Chip
                label={podcast.folder ?? "Add to folder"}
                icon="folder-outline"
                accessibilityLabel={podcast.folder ? `Folder, ${podcast.folder}` : undefined}
                onPress={onAssignFolder}
              />
            </View>
            {placing ? (
              <View className="w-full gap-3 rounded-xl bg-raised p-4">
                <Text type="title">Tap the last episode you heard</Text>
                <Text>It and everything older will be marked as listened. Newer episodes go in your queue.</Text>
                <View className="flex-row flex-wrap gap-2">
                  <Button label="I haven't started" kind="primary" onPress={() => onPlace(null)} />
                  <Button label="Cancel" onPress={() => setPlacing(false)} />
                </View>
              </View>
            ) : null}
            <View className="w-full gap-3">
              <SearchField
                placeholder="Search episodes"
                value={search}
                onChange={setSearch}
                onClear={() => setSearch("")}
              />
              <Segments options={FILTERS} value={filter} format={(f) => f} onChange={setFilter} />
            </View>
          </View>
        }
        ListEmptyComponent={
          updatedAt === undefined ? (
            <ActivityIndicator className="mt-8" color={colors.faint} />
          ) : search.trim() ? (
            <EmptyState title="No episodes match" message={filter === "Unheard" ? "Try All to include ones you've heard" : undefined} />
          ) : filter === "Unheard" ? (
            <EmptyState title="You're all caught up" message="Episodes you've heard are under All" />
          ) : (
            <EmptyState title="No episodes yet" message="Pull down in your library to check again" />
          )
        }
        onEndReached={() => {
          if (episodes.length === limit) setLimit((l) => l + 50);
        }}
        onEndReachedThreshold={0.3}
      />
      <MiniPlayer atScreenBottom />
    </View>
  );
}
