import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export async function notifyNewEpisodes(
  podcastName: string,
  count: number,
  artworkUrl?: string | null,
) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: podcastName,
      body: count === 1 ? "1 new episode available" : `${count} new episodes available`,
      ...(artworkUrl ? { data: { artworkUrl } } : {}),
    },
    trigger: null, // immediate
  });
}
