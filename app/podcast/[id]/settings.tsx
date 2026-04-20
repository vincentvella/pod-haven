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
      headerTitleStyle: { fontSize: 24 },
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
    <View className="flex-1 bg-slate-950 px-4">
      <Text className="px-0">
        Enter the podcast number you are caught up to
      </Text>
      <TextInput
        className="bg-slate-800 text-slate-200 text-xl p-2 z-0 rounded-xl mb-2"
        onChangeText={setPodcastNumber}
      />
      <Pressable
        onPress={onSave}
        className="bg-green-500 rounded-full p-2 items-center"
      >
        <Text type="subtitle">Save</Text>
      </Pressable>

      <Text>To remove a podcast and all episodes, click the remove button</Text>
      <Pressable
        onPress={() => onRemove()}
        className="rounded-full p-2 items-center border-red-500 border-2"
      >
        <Text type="subtitle">Remove</Text>
      </Pressable>
    </View>
  );
}
