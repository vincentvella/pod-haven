import { useState, type ReactNode } from "react";
import { Alert, ScrollView, Switch, View } from "react-native";
import Constants from "expo-constants";
import { reloadAsync } from "expo-updates";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TrackPlayer from "react-native-track-player";
import { addPodcast, removeEverything } from "@/api/podcasts";
import { Button } from "@/components/Button";
import { Segments } from "@/components/Segments";
import { Text } from "@/components/Text";
import { useListeningStats } from "@/hooks/useListeningStats";
import { usePagePadding } from "@/hooks/usePagePadding";
import { useRefresh } from "@/hooks/useRefresh";
import { SKIP_INTERVAL_STEPS, SPEED_STEPS, useSettings } from "@/hooks/useSettings";
import { analytics } from "@/services/analytics/analytics";
import { exportOpml, importOpml } from "@/services/opml/opml";
import { useColors } from "@/services/theme/useColors";
import { signOut, useAccount } from "@/sync/account";
import { AccountSettings } from "@/components/AccountSettings";
import { openPrivacyPolicy, openSupport } from "@/utils/links";
import { formatLength } from "@/utils/time";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="mt-8 gap-4">
      <Text type="title" accessibilityRole="header" className="text-xl">{title}</Text>
      {children}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View accessible className="flex-row flex-wrap justify-between gap-x-4 pb-3 border-b border-line">
      <Text>{label}</Text>
      <Text type="title" style={{ fontVariant: ["tabular-nums"] }}>{value}</Text>
    </View>
  );
}

const listened = (count: number, seconds: number) =>
  [`${count} episode${count === 1 ? "" : "s"}`, formatLength(seconds)].filter(Boolean).join(", ");

export default function SettingsScreen() {
  const { top } = useSafeAreaInsets();
  const paddingHorizontal = usePagePadding(560);
  const colors = useColors();
  const { settings, update } = useSettings();
  const { refresh } = useRefresh();
  const stats = useListeningStats();
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const account = useAccount();
  const [sharing, setSharing] = useState(() => analytics?.isOn() ?? false);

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
      analytics?.capture("subscriptions imported", {});
      const failed = added.length ? await refresh(added) : [];
      const already = entries.length - added.length;
      Alert.alert(
        "Import finished",
        [
          `Added ${added.length} podcast${added.length !== 1 ? "s" : ""}.`,
          already && `${already} already in your library.`,
          failed.length && `Couldn't load episodes for ${failed.map((p) => p.collectionName ?? p.feedUrl).join(", ")}.`,
        ].filter(Boolean).join(" "),
      );
    } catch {
      Alert.alert("Import failed", "That file couldn't be read. Choose an OPML file exported from a podcast app.");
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

  const deleteEverything = () => {
    Alert.alert(
      "Delete everything?",
      [
        "This deletes your podcasts, bookmarks, listening history and downloads from this device. It cannot be undone.",
        account?.signedIn && "It also signs you out. Your account and other devices keep their copy.",
        !!account?.waiting && "Some changes haven't reached your account yet and will be lost.",
      ].filter(Boolean).join(" "),
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete everything",
          style: "destructive",
          onPress: async () => {
            await TrackPlayer.reset();
            await signOut();
            removeEverything();
            reloadAsync().catch(() => {});
          },
        },
      ],
    );
  };

  return (
    <View className="flex-1 bg-page" style={{ paddingTop: top }}>
    <ScrollView contentContainerStyle={{ paddingHorizontal, paddingTop: 16, paddingBottom: 48 }}>
      <Text type="heading">Settings</Text>

      <Section title="Playback">
        <View className="gap-2">
          <Text type="title">Speed</Text>
          <Text type="subtitle">For shows that don't have their own speed set in the player</Text>
          <Segments
            options={SPEED_STEPS}
            value={settings.playbackSpeed}
            format={(v) => `${v}x`}
            onChange={(v) => update({ playbackSpeed: v })}
          />
        </View>
        <View className="gap-2">
          <Text type="title">Skip back and forward by</Text>
          <Segments
            options={SKIP_INTERVAL_STEPS}
            value={settings.skipInterval}
            format={(v) => `${v} sec`}
            onChange={(v) => update({ skipInterval: v })}
          />
        </View>
        <View className="flex-row items-center justify-between gap-4 min-h-[44px]">
          <Text type="title" className="flex-1">Play the next episode</Text>
          <Switch
            accessibilityLabel="Play the next episode"
            value={settings.autoAdvance}
            onValueChange={(v) => { update({ autoAdvance: v }); }}
            trackColor={{ true: colors.moss, false: colors.raised }}
          />
        </View>
      </Section>

      <Section title="Listening">
        <Stat label="This week" value={listened(stats.weekEpisodes, stats.weekSeconds)} />
        <Stat label="All time" value={listened(stats.totalEpisodes, stats.totalSeconds)} />
        {stats.topPodcast && <Stat label="Most played" value={stats.topPodcast} />}
      </Section>

      <Section title="Subscriptions">
        <Text type="subtitle">Move your podcasts to or from another app with an OPML file</Text>
        <Button label="Import subscriptions" busy={importing} onPress={onImport} />
        <Button label="Export subscriptions" busy={exporting} onPress={onExport} />
      </Section>

      {account && (
        <Section title="Account">
          <AccountSettings account={account} />
        </Section>
      )}

      {analytics && (
        <Section title="Anonymous usage and errors">
          <View className="flex-row items-center justify-between gap-4 min-h-[44px]">
            <Text type="title" className="flex-1">Share anonymous usage and errors</Text>
            <Switch
              accessibilityLabel="Share anonymous usage and errors"
              value={sharing}
              onValueChange={(on) => {
                analytics?.setOn(on);
                setSharing(on);
              }}
              trackColor={{ true: colors.moss, false: colors.raised }}
            />
          </View>
          <Text type="subtitle">
            Which screens and features get used and what goes wrong, under a random ID. It never includes your podcasts,
            what you listen to or your email address.
          </Text>
        </Section>
      )}

      <Section title="This device">
        <Button label="Delete everything" kind="danger" onPress={deleteEverything} />
      </Section>

      <Section title="About">
        <Button label="Get help" onPress={openSupport} />
        <Button label="Privacy policy" onPress={openPrivacyPolicy} />
      </Section>

      <Text type="subtitle" className="mt-8 text-center">
        Podpocket {Constants.expoConfig?.version}
      </Text>
      <Text type="subtitle" className="mt-2 text-center">
        Search and popular shows come from Apple Podcasts. Apple and Apple Podcasts are trademarks of
        Apple Inc., registered in the U.S. and other countries.
      </Text>
    </ScrollView>
    </View>
  );
}
