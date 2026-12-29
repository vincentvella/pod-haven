import { Tabs } from "expo-router";
import { BottomTabBar } from "expo-router/js-tabs";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { type IconName } from "@/components/IconButton";
import { MiniPlayer } from "@/services/audio/MiniPlayer";
import { useColors } from "@/services/theme/useColors";

const TABS: { name: string; title: string; icon: IconName; active: IconName }[] = [
  { name: "your-queue", title: "Queue", icon: "albums-outline", active: "albums" },
  { name: "home", title: "Library", icon: "library-outline", active: "library" },
  { name: "search", title: "Search", icon: "search-outline", active: "search" },
  { name: "history", title: "History", icon: "time-outline", active: "time" },
  { name: "settings", title: "Settings", icon: "settings-outline", active: "settings" },
];

export default function TabLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => (
        <>
          <MiniPlayer />
          <BottomTabBar {...props} />
        </>
      )}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.moss,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen name="index" options={{ href: null }} />
      {TABS.map(({ name, title, icon, active }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => (
              <TabBarIcon name={focused ? active : icon} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
