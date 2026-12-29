import { forwardRef, useImperativeHandle, useRef, useState, useMemo } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/Text";
import {
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { Sheet, type SheetRef } from "@/components/Sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { eq } from "drizzle-orm";
import * as WebBrowser from "expo-web-browser";
import RenderHtml, { type MixedStyleDeclaration } from "react-native-render-html";
import type palette from "@/constants/palette";
import { useColors } from "@/services/theme/useColors";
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

const htmlStyles = (c: typeof palette.light) => {
  const block = { marginTop: 0, marginBottom: 12 };
  const heading = { color: c.ink, fontSize: 18, fontWeight: "600" as const, marginTop: 12, marginBottom: 4 };
  const tags: Record<string, MixedStyleDeclaration> = {
    a: { color: c.moss, textDecorationLine: "underline" },
    p: block,
    ul: { ...block, paddingLeft: 0 },
    ol: { ...block, paddingLeft: 0 },
    li: { marginBottom: 4 },
    h1: heading,
    h2: heading,
    h3: { ...heading, fontSize: 16 },
    strong: { color: c.ink },
    b: { color: c.ink },
    code: { fontFamily: "Courier" },
    blockquote: { color: c.faint, paddingLeft: 12, borderLeftColor: c.line, borderLeftWidth: 2, marginVertical: 8 },
  };
  return { base: { color: c.soft, fontSize: 15, lineHeight: 23 }, tags };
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
  const sheetRef = useRef<SheetRef>(null);
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const colors = useColors();
  const { base, tags } = useMemo(() => htmlStyles(colors), [colors]);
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
        setTitle(episode.title ?? "Show notes");
        setHtml(episode.content_encoded ?? episode.description ?? "");
      }
      requestAnimationFrame(() => sheetRef.current?.present());
    },
  }));

  const contentWidth = width - 32;

  return (
    <Sheet ref={sheetRef} snapPoints={["60%", "92%"]}>
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 32 }}
      >
        <View className="py-3 mb-2">
          <Text type="heading" className="text-2xl">{title}</Text>
        </View>

        {html ? (
          <RenderHtml
            contentWidth={contentWidth}
            source={{ html }}
            baseStyle={base}
            tagsStyles={tags}
            renderersProps={renderersProps}
            defaultTextProps={{ selectable: true }}
          />
        ) : (
          <Text type="subtitle">This episode has no show notes</Text>
        )}
      </BottomSheetScrollView>
    </Sheet>
  );
});

export default ShowNotesSheet;
