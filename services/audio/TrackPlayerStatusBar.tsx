import { Pressable } from "@/components/Pressable";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { View, useWindowDimensions } from "react-native";
import TrackPlayer, {
  useActiveTrack,
  useProgress,
  useIsPlaying,
  useTrackPlayerEvents,
  Event,
  State,
} from "react-native-track-player";
import Scrubber from "@/components/Scrubber";
import { saveEpisodeProgress } from "./progressHandlers";
import { useEffect, useRef, useState, useCallback } from "react";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { spring } from "@/constants/springs";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSettings, SPEED_STEPS } from "@/hooks/useSettings";
import { usePodcastSpeeds } from "@/hooks/usePodcastSpeeds";
import UpNextSheet, { UpNextSheetRef } from "./UpNextSheet";
import ShowNotesSheet, { ShowNotesSheetRef } from "./ShowNotesSheet";
import BookmarksSheet, { BookmarksSheetRef } from "./BookmarksSheet";
import ChaptersSheet, { ChaptersSheetRef } from "./ChaptersSheet";
import TranscriptSheet, { TranscriptSheetRef } from "./TranscriptSheet";
import SleepTimerSheet, { SleepTimerSheetRef, SleepMode } from "./SleepTimerSheet";
import { db } from "@/db/db";
import { episodes as episodesTable } from "@/db/schema";
import { eq } from "drizzle-orm";

const PANEL_HEIGHT = 208;
const EXPANDED_EXTRA = 84;
const HIDDEN = -(PANEL_HEIGHT + EXPANDED_EXTRA + 20);

const SLEEP_OPTIONS = [15, 30, 45, 60]; // minutes

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatSleep(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function ratio(n: number, d: number) {
  return d > 0 ? Math.max(0, Math.min(1, n / d)) : 0;
}

function AudioSeeker() {
  const progress = useProgress(500);
  const { width } = useWindowDimensions();
  // panel sits inset 8pt on each side, then px-4 inside gives 16pt more per side.
  const scrubberWidth = width - 48;

  return (
    <View className="px-4 gap-1">
      <Scrubber
        width={scrubberWidth}
        progress={ratio(progress.position, progress.duration)}
        buffer={ratio(progress.buffered, progress.duration)}
        onScrubEnd={async (value) => {
          const newPosition = Math.floor(progress.duration * value);
          await TrackPlayer.seekTo(newPosition);
          const track = await TrackPlayer.getActiveTrack();
          if (track?.id) await saveEpisodeProgress(Number(track.id), newPosition);
        }}
      />
      <View className="flex-row justify-between">
        <Text type="subtitle" className="text-xs">
          {formatTime(Math.floor(Math.min(progress.position, progress.duration)))}
        </Text>
        <Text type="subtitle" className="text-xs">
          {formatTime(Math.floor(progress.duration))}
        </Text>
      </View>
    </View>
  );
}

/** The player's own state slips from "error" back to "buffering", so remember the error. */
function usePlaybackFailed() {
  const [failed, setFailed] = useState(false);
  useTrackPlayerEvents(
    [Event.PlaybackError, Event.PlaybackActiveTrackChanged, Event.PlaybackState],
    (e) => {
      if (e.type === Event.PlaybackError) setFailed(true);
      else if (e.type === Event.PlaybackActiveTrackChanged || e.state === State.Playing) setFailed(false);
    },
  );
  return failed;
}

export default function TrackPlayerStatusBar() {
  const { playing: isPlaying } = useIsPlaying();
  const currentTrack = useActiveTrack();
  const failed = usePlaybackFailed();
  const bottomPos = useSharedValue(HIDDEN);
  const tabBarOffset = 8;
  const { settings, update } = useSettings();
  const { speeds, setSpeed } = usePodcastSpeeds();
  const upNextRef = useRef<UpNextSheetRef>(null);
  const showNotesRef = useRef<ShowNotesSheetRef>(null);
  const bookmarksRef = useRef<BookmarksSheetRef>(null);
  const chaptersRef = useRef<ChaptersSheetRef>(null);
  const transcriptRef = useRef<TranscriptSheetRef>(null);
  const sleepTimerSheetRef = useRef<SleepTimerSheetRef>(null);
  const feedUrl = (currentTrack?.feedUrl as string | undefined) ?? "";
  const activeSpeed = feedUrl && speeds[feedUrl] != null ? speeds[feedUrl] : settings.playbackSpeed;

  // Expanded state — shows chapters / notes / transcript / bookmarks row below the controls
  const [expanded, setExpanded] = useState(false);
  const expandProgress = useSharedValue(0);
  useEffect(() => {
    expandProgress.value = withSpring(expanded ? 1 : 0, { ...spring.enter });
  }, [expanded]);

  // Availability flags for the expanded info actions
  const [hasChapters, setHasChapters] = useState(false);
  const [hasTranscript, setHasTranscript] = useState(false);
  const [hasNotes, setHasNotes] = useState(false);
  useEffect(() => {
    if (!currentTrack?.id) {
      setHasChapters(false);
      setHasTranscript(false);
      setHasNotes(false);
      return;
    }
    db
      .select({
        chaptersUrl: episodesTable.chaptersUrl,
        transcriptUrl: episodesTable.transcriptUrl,
        description: episodesTable.description,
        content_encoded: episodesTable.content_encoded,
      })
      .from(episodesTable)
      .where(eq(episodesTable.id, Number(currentTrack.id)))
      .then((rows) => {
        const e = rows[0];
        setHasChapters(!!e?.chaptersUrl);
        setHasTranscript(!!e?.transcriptUrl);
        setHasNotes(!!(e?.description || e?.content_encoded));
      })
      .catch(() => {});
  }, [currentTrack?.id]);

  // Sleep timer — either a countdown in seconds or "end of episode" mode
  const [sleepMode, setSleepMode] = useState<SleepMode>(null);
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sleepAtEndTrackIdRef = useRef<string | null>(null);

  const clearSleepTimer = () => {
    if (sleepIntervalRef.current) {
      clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepRemaining(null);
    setSleepMode(null);
    sleepAtEndTrackIdRef.current = null;
  };

  const startSleepTimer = (minutes: number) => {
    clearSleepTimer();
    setSleepMode("timer");
    setSleepRemaining(minutes * 60);
    sleepIntervalRef.current = setInterval(() => {
      setSleepRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(sleepIntervalRef.current!);
          sleepIntervalRef.current = null;
          TrackPlayer.pause();
          setSleepMode(null);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const startSleepAtEndOfEpisode = () => {
    clearSleepTimer();
    setSleepMode("endOfEpisode");
    sleepAtEndTrackIdRef.current = currentTrack?.id ?? null;
  };

  // Pause when the active track changes away from the one we locked in.
  useEffect(() => {
    if (sleepMode !== "endOfEpisode") return;
    if (!sleepAtEndTrackIdRef.current) return;
    if (currentTrack?.id && currentTrack.id !== sleepAtEndTrackIdRef.current) {
      TrackPlayer.pause();
      clearSleepTimer();
    }
  }, [currentTrack?.id, sleepMode]);

  const openSleepPicker = () => {
    sleepTimerSheetRef.current?.open({ mode: sleepMode, remainingSeconds: sleepRemaining });
  };

  useEffect(() => {
    return () => { if (sleepIntervalRef.current) clearInterval(sleepIntervalRef.current); };
  }, []);

  useEffect(() => {
    bottomPos.value = withSpring(currentTrack ? tabBarOffset : HIDDEN, {
      ...spring.enter,
    });
    if (!currentTrack) clearSleepTimer();
  }, [currentTrack, tabBarOffset]);

  useEffect(() => {
    if (currentTrack) TrackPlayer.setRate(activeSpeed);
  }, [currentTrack, activeSpeed]);

  const cycleSpeed = () => {
    const idx = SPEED_STEPS.indexOf(activeSpeed);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    // If there's a feedUrl, store as per-podcast override; otherwise update global default
    if (feedUrl) {
      setSpeed(feedUrl, next);
    } else {
      update({ playbackSpeed: next });
    }
    TrackPlayer.setRate(next);
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) bottomPos.value = tabBarOffset - e.translationY;
    })
    .onEnd((e) => {
      if (e.translationY < -40) {
        // swipe up — open Up Next sheet
        bottomPos.value = withSpring(tabBarOffset, spring.exit);
        upNextRef.current?.open();
      } else if (e.translationY > PANEL_HEIGHT * 0.4) {
        bottomPos.value = withSpring(HIDDEN, spring.exit);
        TrackPlayer.reset();
        clearSleepTimer();
      } else {
        bottomPos.value = withSpring(tabBarOffset, spring.exit);
      }
    })
    .runOnJS(true);

  const animatedStyle = useAnimatedStyle(() => ({
    bottom: bottomPos.value,
    height: PANEL_HEIGHT + expandProgress.value * EXPANDED_EXTRA,
  }));

  const expandedContentStyle = useAnimatedStyle(() => ({
    opacity: expandProgress.value,
    transform: [{ translateY: (1 - expandProgress.value) * -8 }],
  }));

  const skip = settings.skipInterval;
  const sleepActive = sleepMode !== null;

  return (
    <>
    <UpNextSheet ref={upNextRef} />
    <ShowNotesSheet ref={showNotesRef} />
    <BookmarksSheet ref={bookmarksRef} />
    <ChaptersSheet ref={chaptersRef} />
    <TranscriptSheet ref={transcriptRef} />
    <SleepTimerSheet
      ref={sleepTimerSheetRef}
      onSelect={(sel) => {
        if (sel.kind === "off") clearSleepTimer();
        else if (sel.kind === "timer") startSleepTimer(sel.minutes);
        else if (sel.kind === "endOfEpisode") startSleepAtEndOfEpisode();
      }}
    />
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: 8,
            right: 8,
            height: PANEL_HEIGHT,
            borderRadius: 20,
            backgroundColor: "#1e293b",
            borderWidth: 1,
            borderColor: "#334155",
            overflow: "hidden",
          },
          animatedStyle,
        ]}
      >
        {/* Drag handle */}
        <View className="items-center pt-2 pb-1">
          <View className="w-8 h-1 rounded-full bg-slate-600" />
        </View>

        <View className="px-4 gap-1">
          <Text type="title" className="text-center" numberOfLines={1}>
            {currentTrack?.title}
          </Text>
          <Text type="subtitle" className="text-center" numberOfLines={1}>
            {failed ? "Couldn't load the audio. Tap play to retry" : currentTrack?.artist}
          </Text>
        </View>

        <AudioSeeker />

        <View className="flex-row justify-center items-start gap-8 mt-1">
          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(-skip)}>
            <View className="items-center gap-0.5" style={{ marginTop: 8 }}>
              <TabBarIcon name="play-back-circle" color="#9ca3af" size={40} />
              <Text type="subtitle" className="text-xs">{skip}s</Text>
            </View>
          </Pressable>

          <Pressable
            activeScale={0.85}
            onPress={async () =>
              failed ? TrackPlayer.retry() : isPlaying ? TrackPlayer.pause() : TrackPlayer.play()
            }
          >
            <TabBarIcon
              name={isPlaying && !failed ? "pause-circle-sharp" : "play-circle-sharp"}
              color="white"
              size={56}
            />
          </Pressable>

          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(skip)}>
            <View className="items-center gap-0.5" style={{ marginTop: 8 }}>
              <TabBarIcon name="play-forward-circle" color="#9ca3af" size={40} />
              <Text type="subtitle" className="text-xs">{skip}s</Text>
            </View>
          </Pressable>
        </View>

        {/* Bottom action row: speed + sleep (left), ellipsis expand (right) */}
        <View className="flex-row items-center justify-between px-4 mt-1">
          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={cycleSpeed}
              hitSlop={8}
              className="bg-slate-700 rounded-lg px-2 py-1"
            >
              <Text className="text-white text-xs font-semibold">
                {activeSpeed === 1 ? "1x" : `${activeSpeed}x`}
              </Text>
            </Pressable>

            <Pressable
              onPress={openSleepPicker}
              hitSlop={8}
              className={`flex-row items-center gap-1 rounded-lg px-2 py-1 ${sleepActive ? "bg-indigo-500/30" : "bg-slate-700"}`}
            >
              <TabBarIcon
                name="moon"
                color={sleepActive ? "#a5b4fc" : "#9ca3af"}
                size={12}
              />
              {sleepMode === "timer" && sleepRemaining !== null && (
                <Text className="text-indigo-300 text-xs font-semibold">
                  {formatSleep(sleepRemaining)}
                </Text>
              )}
              {sleepMode === "endOfEpisode" && (
                <Text className="text-indigo-300 text-xs font-semibold">End</Text>
              )}
            </Pressable>
          </View>

          <Pressable
            onPress={() => setExpanded((v) => !v)}
            hitSlop={10}
            className={`rounded-lg px-2 py-1 ${expanded ? "bg-indigo-500/30" : "bg-slate-700"}`}
          >
            <TabBarIcon
              name={expanded ? "chevron-down" : "ellipsis-horizontal"}
              color={expanded ? "#a5b4fc" : "#9ca3af"}
              size={14}
            />
          </Pressable>
        </View>

        {/* Expanded info actions row — chapters / notes / transcript / bookmarks */}
        <Animated.View
          pointerEvents={expanded ? "auto" : "none"}
          style={[
            { marginTop: 12, paddingHorizontal: 12 },
            expandedContentStyle,
          ]}
        >
          <View className="flex-row justify-around">
            {([
              { key: "chapters", icon: "list-outline", label: "Chapters", enabled: hasChapters && !!currentTrack?.id, onPress: () => { if (currentTrack?.id) chaptersRef.current?.open(currentTrack.id); } },
              { key: "notes", icon: "document-text-outline", label: "Notes", enabled: hasNotes && !!currentTrack?.id, onPress: () => { if (currentTrack?.id) showNotesRef.current?.open(currentTrack.id); } },
              { key: "transcript", icon: "chatbubble-ellipses-outline", label: "Transcript", enabled: hasTranscript && !!currentTrack?.id, onPress: () => { if (currentTrack?.id) transcriptRef.current?.open(currentTrack.id); } },
              { key: "bookmarks", icon: "bookmark-outline", label: "Bookmarks", enabled: !!currentTrack?.id, onPress: () => {
                if (currentTrack?.id) bookmarksRef.current?.open(Number(currentTrack.id));
              } },
            ] as const).map((item) => (
              <Pressable
                key={item.key}
                onPress={item.onPress}
                disabled={!item.enabled}
                className={`items-center gap-1 py-1 ${item.enabled ? "" : "opacity-40"}`}
                hitSlop={6}
              >
                <View className="w-10 h-10 rounded-full bg-slate-700 items-center justify-center">
                  <TabBarIcon name={item.icon as any} color="#cbd5e1" size={18} />
                </View>
                <Text className="text-gray-400 text-[10px]">{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>

      </Animated.View>
    </GestureDetector>
    </>
  );
}
