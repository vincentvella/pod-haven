import { forwardRef, useImperativeHandle, useRef, useState, useCallback } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/Text";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { eq } from "drizzle-orm";
import * as WebBrowser from "expo-web-browser";
import RenderHtml, { type MixedStyleDeclaration } from "react-native-render-html";
import TrackPlayer from "react-native-track-player";

// Parse timestamp anchors like #t=MM:SS, #t=HH:MM:SS, or #t=SS into seconds.
// URI normalization may have munged "#t=00:57" into something with slashes
// or percent-escaping, so match the "t=..." fragment anywhere.
function parseTimestampHref(href: string): number | null {
  const decoded = decodeURIComponent(href);
  const m = decoded.match(/(?:^|[#&?])t=(\d{1,2}(?::\d{2}){0,2})(?:$|&)/);
  if (!m) return null;
  const parts = m[1].split(":").map(Number);
  if (parts.some(isNaN)) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0];
}

export type ShowNotesSheetRef = { open: (episodeId: string) => void };

const baseStyle: MixedStyleDeclaration = {
  color: "#d1d5db",
  fontSize: 14,
  lineHeight: 22,
};

const tagsStyles: Record<string, MixedStyleDeclaration> = {
  a: { color: "#a5b4fc", textDecorationLine: "underline" },
  p: { marginTop: 0, marginBottom: 10 },
  ul: { marginTop: 0, marginBottom: 10, paddingLeft: 0 },
  ol: { marginTop: 0, marginBottom: 10, paddingLeft: 0 },
  li: { marginBottom: 4 },
  h1: { color: "#fff", fontSize: 20, fontWeight: "700", marginTop: 12, marginBottom: 6 },
  h2: { color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 12, marginBottom: 6 },
  h3: { color: "#fff", fontSize: 16, fontWeight: "600", marginTop: 10, marginBottom: 4 },
  strong: { color: "#fff" },
  b: { color: "#fff" },
  em: { fontStyle: "italic" },
  i: { fontStyle: "italic" },
  code: { color: "#f5d0fe", fontFamily: "Courier", fontSize: 13 },
  blockquote: { color: "#9ca3af", fontStyle: "italic", paddingLeft: 10, borderLeftColor: "#334155", borderLeftWidth: 3, marginVertical: 8 },
};

const renderersProps = {
  a: {
    onPress: (_event: unknown, href: string) => {
      const ts = parseTimestampHref(href);
      if (ts !== null) {
        TrackPlayer.seekTo(ts).catch(() => {});
        return;
      }
      if (href.startsWith("http")) WebBrowser.openBrowserAsync(href).catch(() => {});
    },
  },
};

const ShowNotesSheet = forwardRef<ShowNotesSheetRef>((_, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [title, setTitle] = useState("");
  const [html, setHtml] = useState("");

  useImperativeHandle(ref, () => ({
    open: async (episodeId: string) => {
      const [episode] = await db
        .select({
          title: episodes.title,
          description: episodes.description,
          content_encoded: episodes.content_encoded,
        })
        .from(episodes)
        .where(eq(episodes.id, Number(episodeId)));

      if (episode) {
        setTitle(episode.title ?? "Show Notes");
        setHtml(episode.content_encoded ?? episode.description ?? "");
      }
      requestAnimationFrame(() => sheetRef.current?.present());
    },
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.55} />
    ),
    [],
  );

  const contentWidth = width - 32;

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["60%", "92%"]}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 32 }}
      >
        <View className="py-3 mb-2">
          <Text type="heading" numberOfLines={3}>{title}</Text>
        </View>

        {html ? (
          <RenderHtml
            contentWidth={contentWidth}
            source={{ html }}
            baseStyle={baseStyle}
            tagsStyles={tagsStyles}
            renderersProps={renderersProps}
            defaultTextProps={{ selectable: true }}
          />
        ) : (
          <Text type="subtitle">No show notes available.</Text>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

export default ShowNotesSheet;
