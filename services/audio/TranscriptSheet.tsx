import { forwardRef, useImperativeHandle, useRef, useState, useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import {
  BottomSheetFlatList,
  BottomSheetScrollView,
  type BottomSheetFlatListMethods,
} from "@gorhom/bottom-sheet";
import { Sheet, type SheetRef } from "@/components/Sheet";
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
        className="text-moss underline"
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

function SegmentsList({ segments, open }: { segments: Segment[]; open: boolean }) {
  const { position } = useProgress(500);
  const { bottom } = useSafeAreaInsets();
  const listRef = useRef<BottomSheetFlatListMethods>(null);
  const opened = useRef(false);

  const activeIndex = segments.reduce((best, seg, i) => {
    if (seg.startTime != null && seg.startTime <= position) return i;
    return best;
  }, -1);

  // Open at the line being spoken, once. The sheet blocks scrolling until it is fully open,
  // so it has a single height
  useEffect(() => {
    if (!open || opened.current || activeIndex < 1) return;
    opened.current = true;
    const scroll = () => listRef.current?.scrollToIndex({ index: activeIndex, viewPosition: 0.3, animated: false });
    const id = setTimeout(scroll, 100);
    return () => clearTimeout(id);
  }, [open, activeIndex >= 1]);

  return (
    <BottomSheetFlatList
      ref={listRef}
      onScrollToIndexFailed={({ index, averageItemLength }) => {
        listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
        setTimeout(() => listRef.current?.scrollToIndex({ index, viewPosition: 0.3, animated: false }), 100);
      }}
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
            className={`rounded-xl px-3 py-2 ${isActive ? "bg-raised" : ""}`}
          >
            {item.speaker ? (
              <Text type="subtitle" className="text-xs mb-1">{item.speaker}</Text>
            ) : null}
            <Text
              type={isActive ? "title" : "body"}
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
  const sheetRef = useRef<SheetRef>(null);
  const [parsed, setParsed] = useState<ParsedTranscript | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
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

  return (
    <Sheet ref={sheetRef} snapPoints={["90%"]} onOpen={setOpen}>
      {loading ? (
        <View className="items-center py-12">
          <ActivityIndicator />
        </View>
      ) : unavailable ? (
        <View className="px-6 py-12 items-center gap-2">
          <Text type="heading">Transcript</Text>
          <Text type="subtitle" className="text-center mt-2">
            Couldn't load the transcript
          </Text>
        </View>
      ) : parsed?.kind === "segments" ? (
        <SegmentsList segments={parsed.segments} open={open} />
      ) : parsed?.kind === "plain" ? (
        <PlainText text={parsed.text} />
      ) : null}
    </Sheet>
  );
});

export default TranscriptSheet;
