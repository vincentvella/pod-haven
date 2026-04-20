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
import { getFileExtension } from "@/services/fs/getFileExtension";

export type DownloadButtonProps = {
  id: number;
  uri: string;
};

export default function DownloadButton({ uri, id }: DownloadButtonProps) {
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

  useEffect(() => {
    if (file.current.exists) setDownloaded(true);
  }, []);

  const isDownloading = isAttemptingToDownload && progress !== 0 && progress !== 100;
  const isDisabled = downloaded || isDownloading;

  return (
    <Pressable
      disabled={isDisabled}
      onPress={downloadEpisode}
      hitSlop={8}
      style={{ opacity: isDisabled && !downloaded ? 0.5 : 1 }}
    >
      <View className="w-10 h-10 items-center justify-center">
        {isDownloading && (
          <View className="absolute">
            <CircularProgress
              value={progress}
              radius={18}
              showProgressValue={false}
              activeStrokeWidth={3}
              inActiveStrokeWidth={3}
              duration={1}
              activeStrokeColor="#22c55e"
              inActiveStrokeColor="#334155"
            />
          </View>
        )}
        <TabBarIcon
          name={downloaded ? "checkmark-circle" : "arrow-down-circle-outline"}
          color={downloaded ? "#22c55e" : "#9ca3af"}
          size={22}
        />
      </View>
    </Pressable>
  );
}
