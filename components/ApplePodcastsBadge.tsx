import { Image, Linking } from "react-native";
import { Pressable } from "./Pressable";

type Props = { url: string | null | undefined; show: string | null; height?: number };

/**
 * Apple's terms want its badge, linked, beside whatever comes from its directory. The picture is
 * Apple's own file and mustn't be changed or go under 30 points; nothing shows without a link.
 */
export function ApplePodcastsBadge({ url, show, height = 30 }: Props) {
  if (!url?.startsWith("https://")) return null;
  return (
    <Pressable
      onPress={() => { Linking.openURL(url).catch(() => {}); }}
      hitSlop={6}
      accessibilityRole="link"
      accessibilityLabel={["Listen on Apple Podcasts", show].filter(Boolean).join(", ")}
    >
      <Image
        source={require("@/assets/images/apple-podcasts-badge.png")}
        style={{ height, width: height * (129.155 / 41) }}
        resizeMode="contain"
      />
    </Pressable>
  );
}
