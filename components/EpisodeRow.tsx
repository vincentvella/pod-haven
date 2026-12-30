import { memo } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { View } from "react-native";
import { convertItunesDuraitonToSeconds } from "@/services/audio/convertEpisodesToTracks";
import { useColors } from "@/services/theme/useColors";
import { stripHtml } from "@/utils/html";
import { formatDate, formatLength } from "@/utils/time";
import { Artwork } from "./Artwork";
import { Doorway } from "./Doorway";
import DownloadButton from "./DownloadButton";
import { IconButton } from "./IconButton";
import { Pressable } from "./Pressable";
import { ProgressLine } from "./ProgressLine";
import { Text } from "./Text";

type Props = {
  episode: {
    id: number;
    title: string | null;
    description: string | null;
    created: number | null;
    progress: number | null;
    itunes_duration: string | null;
    enclosures: { url: string }[] | null;
  };
  /** Left out on the show's own page, where they'd repeat on every row. */
  show?: { name: string | null; artwork: string | null };
  note?: string;
  /** Finished: gets a check mark and steps back behind the ones still to hear. */
  listened?: boolean;
  /** What tapping does, when it isn't playing. */
  hint?: string;
  current: boolean;
  playing: boolean;
  onPress: () => void;
  onMore: () => void;
};

export const EpisodeRow = memo(function EpisodeRow({
  episode, show, note, listened = false, hint, current, playing, onPress, onMore,
}: Props) {
  const colors = useColors();
  const description = stripHtml(episode.description ?? "");
  const length = convertItunesDuraitonToSeconds(episode.itunes_duration ?? "");
  const progress = episode.progress ?? 0;
  const started = !listened && progress > 0 && length > progress;
  const meta = [
    formatDate(episode.created),
    started ? `${formatLength(length - progress)} left` : formatLength(length),
    note,
  ].filter(Boolean).join(" · ");

  return (
    <View className="py-3 border-b border-line">
      <Pressable
        onPress={onPress}
        activeScale={0.98}
        accessibilityRole="button"
        accessibilityLabel={[episode.title, show?.name, meta, current && "Playing now"].filter(Boolean).join(", ")}
        accessibilityHint={hint ?? (current ? "Opens the player" : "Plays this episode")}
        className="gap-2"
      >
        <View className="flex-row gap-3">
          {show && <Artwork uri={show.artwork} size={72} recyclingKey={String(episode.id)} />}
          <View className="flex-1 justify-center gap-0.5">
            <Text type="title" numberOfLines={3} className={listened ? "font-normal text-faint" : undefined}>{episode.title}</Text>
            {show && <Text type="subtitle" numberOfLines={1}>{show.name}</Text>}
          </View>
        </View>
        {!!description && <Text numberOfLines={2} className={listened ? "text-faint" : undefined}>{description}</Text>}
        {started && <ProgressLine value={progress / length} />}
      </Pressable>
      <View className="flex-row items-center -mr-2.5">
        {current && (
          <View className="mr-2"><Doorway size={16} lit={playing} /></View>
        )}
        {listened && <Ionicons name="checkmark-circle" size={18} color={colors.moss} style={{ marginRight: 6 }} />}
        <Text type="subtitle" className="flex-1">{meta}</Text>
        <DownloadButton id={episode.id} uri={episode.enclosures?.[0]?.url ?? ""} />
        <IconButton icon="ellipsis-horizontal" label={`More for ${episode.title}`} onPress={onMore} />
      </View>
    </View>
  );
});
