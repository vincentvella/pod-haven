import { useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Artwork } from "@/components/Artwork";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { Pressable } from "@/components/Pressable";
import { Text } from "@/components/Text";
import { usePodcasts } from "@/db/hooks/podcasts";
import { useRefresh } from "@/hooks/useRefresh";
import { useColors } from "@/services/theme/useColors";

const ALL = "__all__";
const NONE = "__none__";
const PADDING = 12;
const GAP = 8;

export default function LibraryScreen() {
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const colors = useColors();
  const { data: podcasts, updatedAt } = usePodcasts();
  const { refresh, refreshing, failed } = useRefresh();
  const [filter, setFilter] = useState(ALL);

  const folders = useMemo(
    () => [...new Set(podcasts.flatMap((p) => p.folder ?? []))].sort(),
    [podcasts],
  );
  // The chosen folder may have just lost its last podcast
  const folder = filter === NONE || folders.includes(filter) ? filter : ALL;
  const shown = podcasts.filter((p) => folder === ALL || (p.folder ?? NONE) === folder);

  const columns = Math.max(2, Math.floor(width / 190));
  const size = Math.floor((width - PADDING * 2) / columns) - GAP;

  return (
    <View className="flex-1 bg-page" style={{ paddingTop: top }}>
      <FlashList
        maintainVisibleContentPosition={{ disabled: true }}
        key={columns}
        numColumns={columns}
        keyExtractor={(item) => String(item.id)}
        data={shown}
        contentContainerStyle={{ paddingHorizontal: PADDING, paddingBottom: 24 }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.navigate(`/podcast/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={[item.collectionName, item.artistName].filter(Boolean).join(", ")}
            style={{ width: size, marginHorizontal: GAP / 2, marginBottom: 20 }}
          >
            <Artwork uri={item.artworkUrl600 ?? item.artworkUrl60} size={size} recyclingKey={String(item.id)} />
            <Text type="title" className="mt-2" numberOfLines={2}>{item.collectionName}</Text>
            <Text type="subtitle" numberOfLines={1}>{item.artistName}</Text>
          </Pressable>
        )}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { refresh(); }} tintColor={colors.faint} />
        }
        ListHeaderComponent={
          <View className="pt-4 pb-4 px-1 gap-3">
            <Text type="heading">Library</Text>
            {failed.length > 0 && !refreshing && (
              <Text type="subtitle">
                Couldn't refresh {failed.map((p) => p.collectionName ?? p.feedUrl).join(", ")}
              </Text>
            )}
            {folders.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <Chip label="All" selected={folder === ALL} onPress={() => setFilter(ALL)} />
                {folders.map((f) => (
                  <Chip key={f} label={f} selected={folder === f} onPress={() => setFilter(f)} />
                ))}
                <Chip label="No folder" selected={folder === NONE} onPress={() => setFilter(NONE)} />
              </ScrollView>
            )}
          </View>
        }
        ListEmptyComponent={
          updatedAt === undefined ? (
            <ActivityIndicator className="mt-16" color={colors.faint} />
          ) : podcasts.length === 0 ? (
            <EmptyState title="Room for your first show" message="Podcasts you follow live here">
              <Button label="Find a podcast" kind="primary" onPress={() => router.navigate("/(tabs)/search")} />
            </EmptyState>
          ) : (
            <EmptyState title="Every podcast is in a folder" />
          )
        }
      />
    </View>
  );
}
