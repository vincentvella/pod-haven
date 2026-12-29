import { useEffect, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import TrackPlayer, { useProgress } from "react-native-track-player";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { eq } from "drizzle-orm";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { Artwork } from "@/components/Artwork";
import { Doorway } from "@/components/Doorway";
import { IconButton, type IconName } from "@/components/IconButton";
import { Pressable } from "@/components/Pressable";
import Scrubber from "@/components/Scrubber";
import { type SheetRef } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useSettings } from "@/hooks/useSettings";
import { useColors } from "@/services/theme/useColors";
import { formatTime } from "@/utils/time";
import { saveEpisodeProgress, sharePosition } from "@/services/audio/progressHandlers";
import { usePlayer, useSpeed } from "@/services/audio/usePlayer";
import BookmarksSheet, { BookmarksSheetRef } from "@/services/audio/BookmarksSheet";
import ChaptersSheet, { ChaptersSheetRef } from "@/services/audio/ChaptersSheet";
import ShowNotesSheet, { ShowNotesSheetRef } from "@/services/audio/ShowNotesSheet";
import TranscriptSheet, { TranscriptSheetRef } from "@/services/audio/TranscriptSheet";
import UpNextSheet, { UpNextSheetRef } from "@/services/audio/UpNextSheet";
import { SleepTimerSheet, useSleepLabel } from "@/services/audio/SleepTimerSheet";

function Seeker({ episodeId, step }: { episodeId: number; step: number }) {
  const { position, duration, buffered } = useProgress(500);
  const seek = async (seconds: number) => {
    await TrackPlayer.seekTo(seconds);
    await saveEpisodeProgress(episodeId, seconds);
    sharePosition(episodeId);
  };
  return (
    <View>
      <Scrubber position={position} duration={duration} buffered={buffered} step={step} onSeek={seek} />
      <View className="flex-row justify-between" accessibilityElementsHidden>
        <Text type="subtitle" style={{ fontVariant: ["tabular-nums"] }}>{formatTime(position)}</Text>
        <Text type="subtitle" style={{ fontVariant: ["tabular-nums"] }}>
          -{formatTime(duration - position)}
        </Text>
      </View>
    </View>
  );
}

function Tool({ icon, text, label, active, perRow, onPress }: {
  icon: IconName;
  text: string;
  label: string;
  active?: boolean;
  perRow: number;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-[56px] items-center justify-center gap-1 py-2"
      style={{ width: `${100 / perRow}%` }}
    >
      <Ionicons name={icon} size={22} color={active ? colors.moss : colors.soft} />
      <Text className={`text-xs text-center ${active ? "text-moss" : "text-soft"}`}>{text}</Text>
    </Pressable>
  );
}

function useEpisodeExtras(id: number) {
  const [extras, setExtras] = useState({ chapters: false, transcript: false, notes: false });
  useEffect(() => {
    const [e] = db
      .select({
        chaptersUrl: episodes.chaptersUrl,
        transcriptUrl: episodes.transcriptUrl,
        description: episodes.description,
        content_encoded: episodes.content_encoded,
      })
      .from(episodes)
      .where(eq(episodes.id, id))
      .all();
    setExtras({
      chapters: !!e?.chaptersUrl,
      transcript: !!e?.transcriptUrl,
      notes: !!(e?.description || e?.content_encoded),
    });
  }, [id]);
  return extras;
}

export default function PlayerScreen() {
  const { track, playing, failed, toggle } = usePlayer();
  const { settings } = useSettings();
  const { speed, cycle } = useSpeed(track?.feedUrl ?? "");
  const sleep = useSleepLabel();
  const { width, height, fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const id = Number(track?.id ?? 0);
  const extras = useEpisodeExtras(id);

  const upNext = useRef<UpNextSheetRef>(null);
  const notes = useRef<ShowNotesSheetRef>(null);
  const bookmarks = useRef<BookmarksSheetRef>(null);
  const chapters = useRef<ChaptersSheetRef>(null);
  const transcript = useRef<TranscriptSheetRef>(null);
  const sleepSheet = useRef<SheetRef>(null);

  if (!track) return <View className="flex-1 bg-page" />;

  const tools = 3 + Object.values(extras).filter(Boolean).length;
  const perRow = tools === 4 ? 4 : 3;
  const skip = settings.skipInterval;
  // Smaller with very large text, so play stays on screen
  const artwork = Math.min(width - 64, height * (fontScale > 1.5 ? 0.2 : 0.4), 420);

  return (
    <BottomSheetModalProvider>
      <View className="flex-1 bg-page">
        <View className="flex-row justify-between px-3 pt-4">
          <IconButton icon="chevron-down" label="Close player" size={26} onPress={() => router.back()} />
          <IconButton icon="list" label="Up next" size={24} onPress={() => upNext.current?.open()} />
        </View>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: bottom + 24, alignItems: "center", flexGrow: 1 }}
        >
          <View className="w-full max-w-[480px] grow justify-evenly gap-6">
            <View className="items-center">
              <Artwork uri={track.artwork as string | undefined} size={artwork} />
            </View>
            <View className="gap-1">
              <Text type="heading" className="text-2xl text-center">{track.title}</Text>
              <Text className={`text-center ${failed ? "text-danger" : ""}`} numberOfLines={2}>
                {failed ? "Couldn't load the audio. Tap play to retry" : track.artist}
              </Text>
            </View>

            <Seeker episodeId={id} step={skip} />

            <View className="flex-row items-center justify-center gap-8">
              <Skip seconds={-skip} />
              <Pressable
                onPress={toggle}
                accessibilityRole="button"
                accessibilityLabel={playing ? "Pause" : "Play"}
              >
                <Doorway size={84} lit={playing} icon={playing ? "pause" : "play"} />
              </Pressable>
              <Skip seconds={skip} />
            </View>

            <View className="flex-row flex-wrap">
              <Tool perRow={perRow} icon="speedometer-outline" text={`${speed}x`} label={`Speed, ${speed} times`} active={speed !== 1} onPress={cycle} />
              <Tool
                perRow={perRow}
                icon={sleep ? "moon" : "moon-outline"}
                text={sleep ?? "Sleep"}
                label={sleep ? `Sleep timer, ${sleep}` : "Sleep timer"}
                active={!!sleep}
                onPress={() => sleepSheet.current?.present()}
              />
              <Tool perRow={perRow} icon="bookmark-outline" text="Bookmarks" label="Bookmarks" onPress={() => bookmarks.current?.open(id)} />
              {extras.notes && (
                <Tool perRow={perRow} icon="document-text-outline" text="Notes" label="Show notes" onPress={() => notes.current?.open(track.id)} />
              )}
              {extras.chapters && (
                <Tool perRow={perRow} icon="bookmarks-outline" text="Chapters" label="Chapters" onPress={() => chapters.current?.open(track.id)} />
              )}
              {extras.transcript && (
                <Tool perRow={perRow} icon="chatbubble-ellipses-outline" text="Transcript" label="Transcript" onPress={() => transcript.current?.open(track.id)} />
              )}
            </View>
          </View>
        </ScrollView>
      </View>
      <UpNextSheet ref={upNext} />
      <ShowNotesSheet ref={notes} />
      <BookmarksSheet ref={bookmarks} />
      <ChaptersSheet ref={chapters} />
      <TranscriptSheet ref={transcript} />
      <SleepTimerSheet ref={sleepSheet} />
    </BottomSheetModalProvider>
  );
}

function Skip({ seconds }: { seconds: number }) {
  const colors = useColors();
  const forward = seconds > 0;
  return (
    <Pressable
      onPress={() => TrackPlayer.seekBy(seconds)}
      accessibilityRole="button"
      accessibilityLabel={`${forward ? "Forward" : "Back"} ${Math.abs(seconds)} seconds`}
      className="w-16 h-16 items-center justify-center"
    >
      <Ionicons
        name="refresh"
        size={34}
        color={colors.ink}
        style={forward ? undefined : { transform: [{ scaleX: -1 }] }}
      />
      <Text className="text-xs text-soft" maxFontSizeMultiplier={1.3}>{Math.abs(seconds)}s</Text>
    </Pressable>
  );
}
