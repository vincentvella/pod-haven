import "../services/audio/registerTrackPlayer";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import migrations from "../drizzle/migrations";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import { useColorScheme } from "@/services/theme/useColorScheme";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { db, expoDb } from "@/db/db";
import useSetupTrackPlayer from "@/services/audio/useSetupTrackPlayer";
import { ActionSheetProvider } from "@/context/ActionSheetContext";
import { requestNotificationPermission } from "@/services/notifications/episodeNotifications";
import { useNowPlayingWidget } from "@/services/audio/useNowPlayingWidget";
import { useNowPlayingActivity } from "@/services/audio/useNowPlayingActivity";

import "react-native-reanimated";
import "../global.css";
import { LogBox } from "react-native";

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

export const unstable_settings = {
  initialRouteName: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const initializedTrackPlayer = useSetupTrackPlayer();
  useNowPlayingWidget();
  useNowPlayingActivity();
  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);

  const colorScheme = useColorScheme();
  const [loaded] = useFonts({});

  useEffect(() => {
    if (loaded && success && initializedTrackPlayer) {
      SplashScreen.hideAsync();
      requestNotificationPermission();
    }
  }, [loaded, success, initializedTrackPlayer]);

  if (!loaded || !success || !initializedTrackPlayer) {
    return null;
  }

  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
      <ActionSheetProvider>
        {__DEV__ && <DrizzleStudio />}
        <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
          <Stack initialRouteName="(tabs)">
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="podcast/[id]/index"
              options={{
                title: "",

                headerTintColor: "#fff",
              }}
            />
            <Stack.Screen name="+not-found" />
          </Stack>
        </ThemeProvider>
      </ActionSheetProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
