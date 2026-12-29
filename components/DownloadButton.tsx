import CircularProgress from "react-native-circular-progress-indicator";
import { Pressable } from "./Pressable";
import { TabBarIcon } from "./navigation/TabBarIcon";
import { View } from "react-native";
import { useActionSheet } from "@/context/ActionSheetContext";
import { removeDownload, startDownload, useDownload } from "@/services/downloads/downloads";

export type DownloadButtonProps = {
  id: number;
  uri: string;
};

const LOOK = {
  none: { icon: "arrow-down", color: "#9ca3af", title: "Download Episode", message: "Tap to save this episode to your device for offline listening." },
  downloading: { icon: "arrow-down", color: "#9ca3af", title: "Downloading", message: "This episode is being saved to your device." },
  failed: { icon: "alert", color: "#f87171", title: "Download failed", message: "The episode couldn't be downloaded. Tap to try again." },
  done: { icon: "save", color: "#22c55e", title: "Remove Download", message: "Tap to delete the local file and free up storage." },
} as const;

export default function DownloadButton({ uri, id }: DownloadButtonProps) {
  const { show } = useActionSheet();
  const state = useDownload(id, uri);
  const look = LOOK[state.status];
  const isDownloading = state.status === "downloading";

  if (!uri) return null;

  return (
    <Pressable
      disabled={isDownloading}
      onPress={() => (state.status === "done" ? removeDownload(id, uri) : startDownload(id, uri))}
      onLongPress={() => show({ title: look.title, message: look.message })}
      hitSlop={8}
      style={{ opacity: isDownloading ? 0.5 : 1 }}
      accessibilityRole="button"
      accessibilityLabel={look.title}
    >
      <View className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center">
        {state.status === "downloading" && (
          <View className="absolute">
            <CircularProgress
              value={state.progress * 100}
              radius={16}
              showProgressValue={false}
              activeStrokeWidth={2}
              inActiveStrokeWidth={2}
              duration={1}
              activeStrokeColor="#22c55e"
              inActiveStrokeColor="#334155"
            />
          </View>
        )}
        <TabBarIcon name={look.icon} color={look.color} size={14} />
      </View>
    </Pressable>
  );
}
