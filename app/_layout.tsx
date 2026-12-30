import "../services/audio/registerTrackPlayer";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
  Stack,
  useSegments,
} from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import migrations from "../drizzle/migrations";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { useColors } from "@/services/theme/useColors";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { db, expoDb } from "@/db/db";
import useSetupTrackPlayer from "@/services/audio/useSetupTrackPlayer";
import { ActionSheetProvider } from "@/context/ActionSheetContext";
import { sweepDownloads } from "@/services/downloads/downloads";
import { refreshIfStale } from "@/hooks/useRefresh";
import { startSync } from "@/sync/library";
import { SCREENSHOTS, showDemoLibrary } from "@/services/screenshots";
import { analytics } from "@/services/analytics/analytics";
import { useNowPlayingWidget } from "@/services/audio/useNowPlayingWidget";

import "react-native-reanimated";
import "../global.css";
import { AppState, LogBox, Text, useColorScheme, View } from "react-native";

LogBox.ignoreLogs([
  // react-native SafeAreaView is deprecated in favour of react-native-safe-area-context;
  // the warning originates from a third-party dependency we don't control.
  "SafeAreaView has been deprecated",
  // react-native-track-player sleep-timer methods are not exposed in the New Architecture
  // Objective-C bridge; we don't use them so the warning is noise.
  "can not be found in the Objective-C definition of the TrackPlayerModule",
  "InteractionManager has been deprecated",
  // @gorhom/bottom-sheet v5 fires this per-frame while an unpresented sheet's
  // BottomSheetFlatList/ScrollView has an uninitialized animated scroll ref.
  // Harmless but fills the console.
  'Tried to dispatch command "scrollTo" with an uninitialized ref',
  // @gorhom/bottom-sheet v5 also warns while re-attaching scroll handles.
  "Couldn't find the scrollable node handle id",
]);

function DrizzleStudio() {
  useDrizzleStudio(expoDb);
  return null;
}

/** Counts app opens and screens. Segments name the route ("podcast/[id]"), never which podcast. */
function CountUsage() {
  const screen = useSegments().filter((s) => !s.startsWith("(")).join("/");
  useEffect(() => {
    // iOS can start the app in the background, where nobody has opened it yet
    let away = AppState.currentState === "background";
    if (!away) analytics?.capture("Application Opened", {});
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") away = true;
      else if (state === "active" && away) {
        away = false;
        analytics?.capture("Application Opened", {});
      }
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (screen) analytics?.capture("$screen", { $screen_name: screen }); // empty while redirecting to the first tab
  }, [screen]);
  return null;
}

export const unstable_settings = {
  anchor: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const initializedTrackPlayer = useSetupTrackPlayer();
  useNowPlayingWidget();
  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);

  const colors = useColors();
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: colors.moss, background: colors.page, card: colors.page, text: colors.ink, border: colors.line },
  };
  const [loaded] = useFonts({});

  useEffect(() => {
    if (error || (loaded && success && initializedTrackPlayer)) SplashScreen.hideAsync();
  }, [error, loaded, success, initializedTrackPlayer]);

  useEffect(() => {
    if (!SCREENSHOTS || !success || !initializedTrackPlayer) return;
    showDemoLibrary().catch((e) => console.error("[screenshots]", e));
  }, [success, initializedTrackPlayer]);

  useEffect(() => {
    if (!success || SCREENSHOTS) return;
    sweepDownloads();
    refreshIfStale();
    startSync();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refreshIfStale();
    });
    return () => sub.remove();
  }, [success]);

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 32, gap: 12, backgroundColor: colors.page }}>
        <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "600" }}>
          Your library couldn't be opened
        </Text>
        <Text style={{ color: colors.soft, fontSize: 16 }}>
          Your podcasts are still on this device. Close Podpocket and open it again. Don't delete
          the app, because that would remove them.
        </Text>
        <Text selectable style={{ color: colors.faint, fontSize: 13 }}>{error.message}</Text>
      </View>
    );
  }

  if (!loaded || !success || !initializedTrackPlayer) {
    return null;
  }

  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
      <ActionSheetProvider>
        {__DEV__ && <DrizzleStudio />}
        <CountUsage />
        <ThemeProvider value={theme}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ title: "Podpocket", headerShown: false }} />
            <Stack.Screen
              name="podcast/[id]/index"
              options={{
                title: "",
                headerBackButtonDisplayMode: "minimal",
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.page },
              }}
            />
            <Stack.Screen name="player" options={{ presentation: "modal", headerShown: false }} />
            <Stack.Screen name="sign-in" options={{ presentation: "modal", headerShown: false }} />
            <Stack.Screen name="+not-found" />
          </Stack>
        </ThemeProvider>
      </ActionSheetProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
