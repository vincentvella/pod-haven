import { ActivityIndicator, Image, View } from "react-native";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { Pressable } from "@/components/Pressable";
import { memo } from "react";

type Props = {
  collectionName: string | null | undefined;
  artistName: string | null | undefined;
  artworkUrl60: string | null | undefined;
  artworkUrl600?: string | null | undefined;
  onPress?: () => void;
  onToggleSave?: () => void;
  isSaved?: boolean;
  isSaving?: boolean;
};

const PodcastCard = memo(function PodcastCard({
  collectionName,
  artistName,
  artworkUrl60,
  artworkUrl600,
  onPress,
  onToggleSave,
  isSaved,
  isSaving,
}: Props) {
  return (
    <Pressable
      className="bg-slate-800 rounded-2xl p-4"
      onPress={onPress}
      activeScale={onPress ? 0.98 : 1}
    >
      <View className="flex-row items-center">
        {(artworkUrl60 ?? artworkUrl600) ? (
          <Image
            source={{ uri: artworkUrl600 ?? artworkUrl60 ?? "" }}
            className="w-16 h-16 rounded-xl"
          />
        ) : (
          <View className="w-16 h-16 rounded-xl bg-slate-700" />
        )}
        <View className="flex-1 ml-4">
          <Text type="title" numberOfLines={2}>
            {collectionName}
          </Text>
          <Text type="subtitle" className="mt-0.5" numberOfLines={1}>
            {artistName}
          </Text>
        </View>
        {onToggleSave && (
          <Pressable
            disabled={isSaving}
            hitSlop={12}
            onPress={onToggleSave}
            className="w-10 h-10 rounded-full bg-green-500 items-center justify-center ml-3"
          >
            {isSaving ? (
              <ActivityIndicator color="black" size="small" />
            ) : isSaved ? (
              <TabBarIcon name="checkmark" color="black" size={18} />
            ) : (
              <TabBarIcon name="add" color="black" size={18} />
            )}
          </Pressable>
        )}
        {!onToggleSave && onPress && (
          <TabBarIcon name="chevron-forward" color="#6b7280" size={18} />
        )}
      </View>
    </Pressable>
  );
});

export default PodcastCard;
