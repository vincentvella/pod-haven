import { forwardRef, useImperativeHandle, useRef, useState, useEffect, useCallback } from "react";
import { View } from "react-native";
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
import { stripHtml } from "@/utils/html";
import * as WebBrowser from "expo-web-browser";
import { Pressable } from "@/components/Pressable";

export type ShowNotesSheetRef = { open: (episodeId: string) => void };

function extractLinks(html: string): { url: string; text: string }[] {
  const re = /<a[^>]+href="([^"]+)"[^>]*>([^<]*)<\/a>/gi;
  const links: { url: string; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const url = m[1];
    const text = m[2].trim();
    if (url.startsWith("http") && text) links.push({ url, text });
  }
  return links;
}

const ShowNotesSheet = forwardRef<ShowNotesSheetRef>((_, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
  const { bottom } = useSafeAreaInsets();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [links, setLinks] = useState<{ url: string; text: string }[]>([]);

  useImperativeHandle(ref, () => ({
    open: async (episodeId: string) => {
      const [episode] = await db
        .select({
          title: episodes.title,
          description: episodes.description,
          content_encoded: episodes.content_encoded,
        })
        .from(episodes)
        .where(eq(episodes.episodeId, episodeId));

      if (episode) {
        const html = episode.content_encoded ?? episode.description ?? "";
        setTitle(episode.title ?? "Show Notes");
        setNotes(stripHtml(html).replace(/\n{3,}/g, "\n\n").trim());
        setLinks(extractLinks(html));
      }
      sheetRef.current?.present();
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
          <Text type="heading" numberOfLines={2}>{title}</Text>
        </View>

        {notes ? (
          <Text type="body" className="leading-6">{notes}</Text>
        ) : (
          <Text type="subtitle">No show notes available.</Text>
        )}

        {links.length > 0 && (
          <View className="mt-6 gap-2">
            <Text type="subtitle" className="uppercase text-xs tracking-widest mb-1">Links</Text>
            {links.map((link, i) => (
              <Pressable
                key={i}
                onPress={() => WebBrowser.openBrowserAsync(link.url)}
                className="bg-slate-800 rounded-xl px-4 py-3"
              >
                <Text className="text-green-400 text-sm" numberOfLines={1}>{link.text}</Text>
                <Text type="subtitle" className="text-xs mt-0.5" numberOfLines={1}>{link.url}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

export default ShowNotesSheet;
