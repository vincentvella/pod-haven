import { Pressable } from "@/components/Pressable";
import { Text } from "@/components/Text";
import { useEpisodes } from "@/db/hooks/episodes";
import { dismissEpisodesOlderThan, removePodcast } from "@/api/podcasts";
import { useGlobalSearchParams, useNavigation, router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, TextInput, View } from "react-native";
import { getId } from "@/utils/getId";

export default function Settings() {
  const navigation = useNavigation();
  const [podcastNumber, setPodcastNumber] = useState("");
  const { id } = useGlobalSearchParams();
  const { data: episodes } = useEpisodes(getId(id));

  useEffect(() => {
    navigation.setOptions({
      title: "Settings",
      headerTitleStyle: { fontSize: 18, color: "#fff" },
    });
  }, []);

  const onSave = async () => {
    const routeId = getId(id);
    const foundEpisode = episodes.find((episode) =>
      episode?.title?.startsWith(podcastNumber),
    );
    if (foundEpisode) {
      await dismissEpisodesOlderThan(routeId, foundEpisode.created ?? 0);
    }
  };

  const onRemove = () => {
    Alert.alert(
      "Remove Podcast",
      "This will delete the podcast and all its episodes. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await removePodcast(getId(id));
            router.replace("/(tabs)/home");
          },
        },
      ],
    );
  };

  return (
    <View className="flex-1 bg-slate-950 px-4 pt-6 gap-6">
      <View className="gap-3">
        <View className="gap-1">
          <Text type="title">Mark listened up to episode</Text>
          <Text type="subtitle">
            Enter the beginning of an episode title to dismiss all older episodes
          </Text>
        </View>
        <TextInput
          placeholder="Episode title…"
          placeholderTextColor="#6b7280"
          className="bg-slate-800 text-white text-base px-4 py-3 rounded-2xl"
          onChangeText={setPodcastNumber}
          value={podcastNumber}
        />
        <Pressable
          onPress={onSave}
          className="bg-green-500 rounded-full py-3 items-center"
        >
          <Text className="text-black font-semibold">Save</Text>
        </Pressable>
      </View>

      <View className="h-px bg-slate-800" />

      <View className="gap-3">
        <View className="gap-1">
          <Text type="title">Remove podcast</Text>
          <Text type="subtitle">
            Deletes this podcast and all its episodes permanently
          </Text>
        </View>
        <Pressable
          onPress={onRemove}
          className="rounded-full py-3 items-center border border-red-500"
        >
          <Text className="text-red-500 font-semibold">Remove Podcast</Text>
        </Pressable>
      </View>
    </View>
  );
}
