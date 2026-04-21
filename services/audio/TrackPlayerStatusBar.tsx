import { Pressable } from "@/components/Pressable";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { View, useWindowDimensions } from "react-native";
import TrackPlayer, {
  useActiveTrack,
  useProgress,
  useIsPlaying,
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

const PANEL_HEIGHT = 208;
const HIDDEN = -(PANEL_HEIGHT + 20);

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
  const scrubberWidth = width - 32;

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
          if (track?.id) await saveEpisodeProgress(track.id, newPosition);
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

export default function TrackPlayerStatusBar() {
  const { playing: isPlaying } = useIsPlaying();
  const currentTrack = useActiveTrack();
  const bottomPos = useSharedValue(HIDDEN);
  const tabBarOffset = 8;
  const { settings, update } = useSettings();
  const { speeds, setSpeed } = usePodcastSpeeds();
  const upNextRef = useRef<UpNextSheetRef>(null);
  const showNotesRef = useRef<ShowNotesSheetRef>(null);
  const bookmarksRef = useRef<BookmarksSheetRef>(null);
  const chaptersRef = useRef<ChaptersSheetRef>(null);
  const transcriptRef = useRef<TranscriptSheetRef>(null);
  const feedUrl = (currentTrack?.headers?.feedUrl as string | undefined) ?? "";
  const activeSpeed = feedUrl && speeds[feedUrl] != null ? speeds[feedUrl] : settings.playbackSpeed;

  // Sleep timer — remaining seconds, null = off
  const [sleepRemaining, setSleepRemaining] = useState<number | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearSleepTimer = () => {
    if (sleepIntervalRef.current) {
      clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepRemaining(null);
  };

  const startSleepTimer = (minutes: number) => {
    clearSleepTimer();
    setSleepRemaining(minutes * 60);
    sleepIntervalRef.current = setInterval(() => {
      setSleepRemaining((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(sleepIntervalRef.current!);
          sleepIntervalRef.current = null;
          TrackPlayer.pause();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const cycleSleepTimer = () => {
    if (sleepRemaining !== null) {
      clearSleepTimer();
      return;
    }
    startSleepTimer(SLEEP_OPTIONS[0]);
  };

  const onLongPressSleep = () => {
    if (sleepRemaining === null) return;
    const currentMinutes = Math.ceil(sleepRemaining / 60);
    const idx = SLEEP_OPTIONS.indexOf(currentMinutes);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    startSleepTimer(next);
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
  }));

  const skip = settings.skipInterval;
  const sleepActive = sleepRemaining !== null;

  return (
    <>
    <UpNextSheet ref={upNextRef} />
    <ShowNotesSheet ref={showNotesRef} />
    <BookmarksSheet ref={bookmarksRef} />
    <ChaptersSheet ref={chaptersRef} />
    <TranscriptSheet ref={transcriptRef} />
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
            {currentTrack?.artist}
          </Text>
        </View>

        <AudioSeeker />

        <View className="flex-row justify-center items-center gap-8 mt-1">
          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(-skip)}>
            <View className="items-center gap-0.5">
              <TabBarIcon name="play-back-circle" color="#9ca3af" size={40} />
              <Text type="subtitle" className="text-xs">{skip}s</Text>
            </View>
          </Pressable>

          <Pressable
            activeScale={0.85}
            onPress={async () =>
              isPlaying ? TrackPlayer.pause() : TrackPlayer.play()
            }
          >
            <TabBarIcon
              name={isPlaying ? "pause-circle-sharp" : "play-circle-sharp"}
              color="white"
              size={56}
            />
          </Pressable>

          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(skip)}>
            <View className="items-center gap-0.5">
              <TabBarIcon name="play-forward-circle" color="#9ca3af" size={40} />
              <Text type="subtitle" className="text-xs">{skip}s</Text>
            </View>
          </Pressable>
        </View>

        {/* Bottom action row: chapters, notes, bookmarks, speed */}
        <View className="flex-row items-center justify-between px-4 mt-1">
          <Pressable
            onPress={cycleSpeed}
            hitSlop={8}
            className="bg-slate-700 rounded-lg px-2 py-1"
          >
            <Text className="text-white text-xs font-semibold">
              {activeSpeed === 1 ? "1x" : `${activeSpeed}x`}
            </Text>
          </Pressable>

          <View className="flex-row items-center gap-3">
            {currentTrack?.id && (
              <Pressable
                hitSlop={10}
                onPress={() => chaptersRef.current?.open(currentTrack.id!)}
                className="bg-slate-700 rounded-lg px-2 py-1"
              >
                <TabBarIcon name="list-outline" color="#9ca3af" size={14} />
              </Pressable>
            )}
            {currentTrack?.id && (
              <Pressable
                hitSlop={10}
                onPress={() => showNotesRef.current?.open(currentTrack.id!)}
                className="bg-slate-700 rounded-lg px-2 py-1"
              >
                <TabBarIcon name="document-text-outline" color="#9ca3af" size={14} />
              </Pressable>
            )}
            {currentTrack?.id && (
              <Pressable
                hitSlop={10}
                onPress={() => transcriptRef.current?.open(currentTrack.id!)}
                className="bg-slate-700 rounded-lg px-2 py-1"
              >
                <TabBarIcon name="chatbubble-ellipses-outline" color="#9ca3af" size={14} />
              </Pressable>
            )}
            {currentTrack?.id && (
              <Pressable
                hitSlop={10}
                onPress={() => bookmarksRef.current?.open(
                  currentTrack.id!,
                  Number(currentTrack.headers?.id ?? 0),
                )}
                className="bg-slate-700 rounded-lg px-2 py-1"
              >
                <TabBarIcon name="bookmark-outline" color="#9ca3af" size={14} />
              </Pressable>
            )}
          </View>
        </View>

        {/* Sleep timer badge */}
        <Pressable
          onPress={cycleSleepTimer}
          onLongPress={onLongPressSleep}
          hitSlop={8}
          style={{ position: "absolute", bottom: 12, left: 16 }}
          className={`flex-row items-center gap-1 rounded-lg px-2 py-1 ${sleepActive ? "bg-indigo-500/30" : "bg-slate-700"}`}
        >
          <TabBarIcon
            name="moon"
            color={sleepActive ? "#a5b4fc" : "#9ca3af"}
            size={12}
          />
          {sleepActive && (
            <Text className="text-indigo-300 text-xs font-semibold">
              {formatSleep(sleepRemaining!)}
            </Text>
          )}
        </Pressable>
      </Animated.View>
    </GestureDetector>
    </>
  );
}
