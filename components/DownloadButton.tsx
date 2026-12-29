import CircularProgress from "react-native-circular-progress-indicator";
import { View } from "react-native";
import { IconButton } from "./IconButton";
import { useActionSheet } from "@/context/ActionSheetContext";
import { removeDownload, startDownload, useDownload } from "@/services/downloads/downloads";
import { useColors } from "@/services/theme/useColors";

const LOOK = {
  none: { icon: "arrow-down-circle-outline", label: "Download" },
  downloading: { icon: "arrow-down", label: "Downloading" },
  failed: { icon: "alert-circle-outline", label: "Download failed. Try again" },
  done: { icon: "arrow-down-circle", label: "Downloaded" },
} as const;

export default function DownloadButton({ uri, id }: { id: number; uri: string }) {
  const { show } = useActionSheet();
  const colors = useColors();
  const state = useDownload(id, uri);
  if (!uri) return null;

  if (state.status === "downloading") {
    return (
      <View
        accessible
        accessibilityLabel={`Downloading, ${Math.round(state.progress * 100)} percent`}
        className="w-11 h-11 items-center justify-center"
      >
        <CircularProgress
          value={state.progress * 100}
          radius={10}
          showProgressValue={false}
          activeStrokeWidth={3}
          inActiveStrokeWidth={3}
          duration={1}
          activeStrokeColor={colors.moss}
          inActiveStrokeColor={colors.line}
        />
      </View>
    );
  }

  const confirmRemove = () =>
    show({
      title: "Downloaded",
      message: "This episode plays without a connection",
      actions: [{ label: "Remove download", destructive: true, onPress: () => removeDownload(id, uri) }],
    });

  return (
    <IconButton
      icon={LOOK[state.status].icon}
      label={LOOK[state.status].label}
      color={state.status === "done" ? colors.moss : state.status === "failed" ? colors.danger : undefined}
      onPress={state.status === "done" ? confirmRemove : () => { startDownload(id, uri); }}
    />
  );
}
