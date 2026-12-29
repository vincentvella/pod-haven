import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { ActivityIndicator, View, ScrollView, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSettings, SPEED_STEPS, SKIP_INTERVAL_STEPS } from "@/hooks/useSettings";
import { reloadAsync } from "expo-updates";
import Updates from "@/services/updates/Updates";
import { importOpml, exportOpml } from "@/services/opml/opml";
import { addPodcast, removeEverything } from "@/api/podcasts";
import { useRefresh } from "@/hooks/useRefresh";
import { useListeningStats } from "@/hooks/useListeningStats";
import { useState } from "react";
import TrackPlayer from "react-native-track-player";

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between gap-4 py-3">
      <View className="flex-1 gap-0.5">
        <Text type="title">{label}</Text>
        {description && <Text type="subtitle" className="text-xs">{description}</Text>}
      </View>
      {children}
    </View>
  );
}

function SegmentControl({
  options,
  value,
  format,
  onChange,
}: {
  options: number[];
  value: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <View className="flex-row bg-slate-700 rounded-xl p-0.5 gap-0.5">
      {options.map((opt) => (
        <Pressable
          key={opt}
          onPress={() => onChange(opt)}
          className={`px-3 py-1.5 rounded-lg ${value === opt ? "bg-slate-500" : ""}`}
        >
          <Text className={`text-xs font-semibold ${value === opt ? "text-white" : "text-gray-400"}`}>
            {format(opt)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <Text type="subtitle" className="text-xs uppercase tracking-widest mb-1 mt-2">
      {title}
    </Text>
  );
}

export default function SettingsScreen() {
  const { top } = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const { refresh } = useRefresh();
  const stats = useListeningStats();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const onImport = async () => {
    setImporting(true);
    try {
      const entries = await importOpml();
      if (!entries) return;
      if (!entries.length) {
        Alert.alert("Nothing to import", "No podcasts were found in that file.");
        return;
      }
      const added = entries.flatMap(
        (e) => addPodcast({ feedUrl: e.feedUrl, collectionName: e.title }) ?? [],
      );
      const failed = added.length ? await refresh(added) : [];
      const already = entries.length - added.length;
      Alert.alert(
        "Import complete",
        [
          `Added ${added.length} podcast${added.length !== 1 ? "s" : ""}.`,
          already && `${already} already in your library.`,
          failed.length && `Couldn't load episodes for ${failed.map((p) => p.collectionName ?? p.feedUrl).join(", ")}.`,
        ].filter(Boolean).join(" "),
      );
    } catch {
      Alert.alert("Import failed", "Could not read the OPML file.");
    } finally {
      setImporting(false);
    }
  };

  const onExport = async () => {
    setExporting(true);
    try {
      await exportOpml();
    } finally {
      setExporting(false);
    }
  };

  const resetDb = () => {
    Alert.alert(
      "Reset Database",
      "This will delete all podcasts, episodes, bookmarks and downloads. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            await TrackPlayer.reset();
            removeEverything();
            reloadAsync().catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-slate-950"
      style={{ paddingTop: top }}
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 4 }}
    >
      <Text type="heading" className="mb-4">Settings</Text>

      <SectionHeader title="Playback" />
      <View className="bg-slate-800 rounded-2xl px-4 divide-y divide-slate-700">
        <SettingRow
          label="Default speed"
          description="Applied when a new episode starts"
        >
          <SegmentControl
            options={SPEED_STEPS}
            value={settings.playbackSpeed}
            format={(v) => `${v}x`}
            onChange={(v) => update({ playbackSpeed: v })}
          />
        </SettingRow>
        <SettingRow
          label="Skip interval"
          description="Seconds jumped by the back / forward buttons"
        >
          <SegmentControl
            options={SKIP_INTERVAL_STEPS}
            value={settings.skipInterval}
            format={(v) => `${v}s`}
            onChange={(v) => update({ skipInterval: v })}
          />
        </SettingRow>
        <SettingRow
          label="Auto-advance"
          description="Play next queued episode when current finishes"
        >
          <Pressable
            onPress={() => update({ autoAdvance: !settings.autoAdvance })}
            className={`w-12 h-7 rounded-full px-0.5 justify-center ${settings.autoAdvance ? "bg-green-500" : "bg-slate-600"}`}
          >
            <View
              style={{ transform: [{ translateX: settings.autoAdvance ? 20 : 2 }] }}
              className="w-5 h-5 rounded-full bg-white"
            />
          </Pressable>
        </SettingRow>
      </View>

      <SectionHeader title="Listening Stats" />
      <View className="bg-slate-800 rounded-2xl p-4 flex-row flex-wrap gap-3">
        {[
          { label: "This week", value: `${stats.weekEpisodes} ep`, sub: `${stats.weekMinutes} min` },
          { label: "All time", value: `${stats.totalEpisodes} ep`, sub: `${stats.totalHours} hrs` },
          { label: "Top podcast", value: stats.topPodcast ?? "—", sub: null },
        ].map((stat) => (
          <View key={stat.label} className="flex-1 min-w-[28%] bg-slate-700 rounded-xl p-3 gap-0.5">
            <Text type="subtitle" className="text-xs">{stat.label}</Text>
            <Text type="title" numberOfLines={2}>{stat.value}</Text>
            {stat.sub && <Text type="subtitle" className="text-xs">{stat.sub}</Text>}
          </View>
        ))}
      </View>

      <SectionHeader title="Library" />
      <View className="bg-slate-800 rounded-2xl px-4">
        <SettingRow
          label="Episodes per podcast"
          description="How many episodes to load on the podcast page"
        >
          <SegmentControl
            options={[25, 50, 100]}
            value={settings.episodesPerPodcast}
            format={(v) => `${v}`}
            onChange={(v) => update({ episodesPerPodcast: v })}
          />
        </SettingRow>
        <View className="h-px bg-slate-700" />
        <View className="flex-row gap-3 py-3">
          <Pressable
            onPress={onImport}
            disabled={importing}
            className="flex-1 flex-row items-center justify-center gap-2 bg-slate-700 rounded-xl py-3"
          >
            {importing
              ? <ActivityIndicator color="white" size="small" />
              : <Text className="text-white font-semibold text-sm">Import OPML</Text>
            }
          </Pressable>
          <Pressable
            onPress={onExport}
            disabled={exporting}
            className="flex-1 flex-row items-center justify-center gap-2 bg-slate-700 rounded-xl py-3"
          >
            {exporting
              ? <ActivityIndicator color="white" size="small" />
              : <Text className="text-white font-semibold text-sm">Export OPML</Text>
            }
          </Pressable>
        </View>
      </View>

      <SectionHeader title="Advanced" />
      <View className="bg-slate-800 rounded-2xl px-4">
        <Updates />
        <View className="h-px bg-slate-700" />
        <View className="py-3">
          <Pressable
            onPress={resetDb}
            className="rounded-full py-3 items-center border border-red-500"
          >
            <Text className="text-red-500 font-semibold">Reset Database</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
