import { forwardRef, useImperativeHandle, useRef, useState, useCallback } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import {
  BottomSheetModal,
  BottomSheetFlatList,
  BottomSheetScrollView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TrackPlayer, { useProgress } from "react-native-track-player";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { stripHtml } from "@/utils/html";
import * as WebBrowser from "expo-web-browser";

const URL_REGEX = /\b(https?:\/\/[^\s<>"']+)/g;

function renderLinkifiedText(body: string) {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  URL_REGEX.lastIndex = 0;
  while ((m = URL_REGEX.exec(body)) !== null) {
    if (m.index > lastIndex) parts.push(body.slice(lastIndex, m.index));
    const url = m[0];
    parts.push(
      <Text
        key={`${m.index}-${url}`}
        className="text-indigo-300 underline"
        onPress={(e) => {
          e.stopPropagation?.();
          WebBrowser.openBrowserAsync(url).catch(() => {});
        }}
      >
        {url}
      </Text>,
    );
    lastIndex = m.index + url.length;
  }
  if (lastIndex < body.length) parts.push(body.slice(lastIndex));
  return parts.length ? parts : [body];
}

export type TranscriptSheetRef = { open: (episodeId: string) => void };

type Segment = { startTime?: number; endTime?: number; speaker?: string; body: string };

type ParsedTranscript =
  | { kind: "segments"; segments: Segment[] }
  | { kind: "plain"; text: string };

const transcriptCache = new Map<string, ParsedTranscript>();

function parseTimestamp(s: string): number {
  // Handles HH:MM:SS.mmm and HH:MM:SS,mmm
  const parts = s.replace(",", ".").split(":").map((p) => parseFloat(p));
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] ?? 0;
}

function parseSrtVtt(text: string): Segment[] {
  const cleaned = text.replace(/^WEBVTT.*?\n\n/s, "");
  const blocks = cleaned.split(/\n\s*\n/).filter((b) => b.trim());
  const segments: Segment[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((l) => l.trim());
    const timeLine = lines.find((l) => l.includes("-->"));
    if (!timeLine) continue;
    const [start, end] = timeLine.split("-->").map((t) => t.trim());
    const bodyLines = lines.filter((l) => l !== timeLine && !/^\d+$/.test(l));
    segments.push({
      startTime: parseTimestamp(start),
      endTime: parseTimestamp(end),
      body: bodyLines.join(" "),
    });
  }
  return segments;
}

async function fetchTranscript(url: string): Promise<ParsedTranscript> {
  const res = await fetch(url);
  const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
  const text = await res.text();

  if (contentType.includes("json") || url.endsWith(".json")) {
    try {
      const json = JSON.parse(text) as { segments?: Segment[] };
      if (json.segments?.length) return { kind: "segments", segments: json.segments };
    } catch {}
  }
  if (text.includes("-->")) {
    const segments = parseSrtVtt(text);
    if (segments.length) return { kind: "segments", segments };
  }
  return { kind: "plain", text: stripHtml(text) };
}

function SegmentsList({ segments }: { segments: Segment[] }) {
  const { position } = useProgress(500);
  const { bottom } = useSafeAreaInsets();

  const activeIndex = segments.reduce((best, seg, i) => {
    if (seg.startTime != null && seg.startTime <= position) return i;
    return best;
  }, -1);

  return (
    <BottomSheetFlatList
      data={segments}
      keyExtractor={(_, i) => String(i)}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
      ListHeaderComponent={
        <View className="py-3 mb-1">
          <Text type="heading">Transcript</Text>
        </View>
      }
      ItemSeparatorComponent={() => <View className="h-2" />}
      renderItem={({ item, index }) => {
        const isActive = index === activeIndex;
        const canSeek = item.startTime != null;
        return (
          <Pressable
            onPress={() => { if (canSeek) TrackPlayer.seekTo(item.startTime!); }}
            disabled={!canSeek}
            className={`rounded-2xl px-4 py-2 ${isActive ? "bg-slate-700" : ""}`}
          >
            {item.speaker ? (
              <Text type="subtitle" className="text-xs mb-1">{item.speaker}</Text>
            ) : null}
            <Text
              type={isActive ? "title" : "body"}
              className={isActive ? "text-white" : ""}
            >
              {renderLinkifiedText(item.body)}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

function PlainText({ text }: { text: string }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <BottomSheetScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}>
      <View className="py-3 mb-1">
        <Text type="heading">Transcript</Text>
      </View>
      <Text type="body">{renderLinkifiedText(text)}</Text>
    </BottomSheetScrollView>
  );
}

const TranscriptSheet = forwardRef<TranscriptSheetRef>((_, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [parsed, setParsed] = useState<ParsedTranscript | null>(null);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useImperativeHandle(ref, () => ({
    open: async (episodeId: string) => {
      setParsed(null);
      setUnavailable(false);
      requestAnimationFrame(() => sheetRef.current?.present());

      if (transcriptCache.has(episodeId)) {
        setParsed(transcriptCache.get(episodeId)!);
        return;
      }

      const [episode] = await db
        .select({ transcriptUrl: episodes.transcriptUrl })
        .from(episodes)
        .where(eq(episodes.id, Number(episodeId)));

      if (!episode?.transcriptUrl) {
        setUnavailable(true);
        return;
      }

      setLoading(true);
      try {
        const result = await fetchTranscript(episode.transcriptUrl);
        transcriptCache.set(episodeId, result);
        setParsed(result);
      } catch {
        setUnavailable(true);
      } finally {
        setLoading(false);
      }
    },
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.55} />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["50%", "90%"]}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      {loading ? (
        <View className="items-center py-12">
          <ActivityIndicator color="white" />
        </View>
      ) : unavailable ? (
        <View className="px-6 py-12 items-center gap-2">
          <Text type="heading">Transcript</Text>
          <Text type="subtitle" className="text-center mt-2">
            This episode doesn't have a transcript available.
          </Text>
        </View>
      ) : parsed?.kind === "segments" ? (
        <SegmentsList segments={parsed.segments} />
      ) : parsed?.kind === "plain" ? (
        <PlainText text={parsed.text} />
      ) : null}
    </BottomSheetModal>
  );
});

export default TranscriptSheet;
