import {
  DownloadProgressData,
  FileSystemNetworkTaskProgressCallback,
  createDownloadResumable,
} from "expo-file-system/legacy";
import { File, Paths } from "expo-file-system";
import CircularProgress from "react-native-circular-progress-indicator";
import { Pressable } from "./Pressable";
import { TabBarIcon } from "./navigation/TabBarIcon";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useActionSheet } from "@/context/ActionSheetContext";
import { getFileExtension } from "@/services/fs/getFileExtension";

export type DownloadButtonProps = {
  id: number;
  uri: string;
};

export default function DownloadButton({ uri, id }: DownloadButtonProps) {
  const { show } = useActionSheet();
  const [isAttemptingToDownload, setIsAttemptingToDownload] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const file = useRef(new File(Paths.document, `${id}.${getFileExtension(uri)}`));

  const onDownloadProgress: FileSystemNetworkTaskProgressCallback<
    DownloadProgressData
  > = ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
    const newValue = (totalBytesWritten / totalBytesExpectedToWrite) * 100;
    const boundary = Math.floor(newValue / 5) * 5;
    setProgress((p) => (boundary > p ? boundary : p));
    if (totalBytesWritten === totalBytesExpectedToWrite) setDownloaded(true);
  };

  const downloadEpisode = async () => {
    if (isAttemptingToDownload) return;
    setIsAttemptingToDownload(true);
    const downloadResumable = createDownloadResumable(
      uri,
      file.current.uri,
      {},
      onDownloadProgress,
    );
    await downloadResumable.downloadAsync();
  };

  const deleteEpisode = () => {
    file.current.delete();
    setDownloaded(false);
    setProgress(0);
    setIsAttemptingToDownload(false);
  };

  useEffect(() => {
    if (file.current.exists) setDownloaded(true);
  }, []);

  const isDownloading = isAttemptingToDownload && progress !== 0 && progress !== 100;
  const isDisabled = isDownloading;

  return (
    <Pressable
      disabled={isDisabled}
      onPress={downloaded ? deleteEpisode : downloadEpisode}
      onLongPress={() =>
        show({
          title: downloaded ? "Remove Download" : "Download Episode",
          message: downloaded
            ? "Tap to delete the local file and free up storage."
            : "Tap to save this episode to your device for offline listening.",
        })
      }
      hitSlop={8}
      style={{ opacity: isDisabled ? 0.5 : 1 }}
    >
      <View className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center">
        {isDownloading && (
          <View className="absolute">
            <CircularProgress
              value={progress}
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
        <TabBarIcon
          name={downloaded ? "save" : "arrow-down"}
          color={downloaded ? "#22c55e" : "#9ca3af"}
          size={14}
        />
      </View>
    </Pressable>
  );
}
