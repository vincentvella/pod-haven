import {
  createLiveActivity,
  type LiveActivityEnvironment,
  type LiveActivityLayout,
} from "expo-widgets";
import { Text, VStack, HStack, Image, Spacer, Button } from "@expo/ui/swift-ui";
import {
  font,
  foregroundColor,
  lineLimit,
  padding,
  frame,
  resizable,
  aspectRatio,
  cornerRadius,
  clipped,
} from "@expo/ui/swift-ui/modifiers";

export type NowPlayingActivityProps = {
  title: string;
  podcast: string;
  isPlaying: boolean;
  artworkPath?: string;
};

function NowPlayingActivity(
  props: NowPlayingActivityProps,
  _env: LiveActivityEnvironment,
): LiveActivityLayout {
  "widget";

  const title = props.title ?? "Episode";
  const podcast = props.podcast ?? "PodHaven";
  const isPlaying = !!props.isPlaying;
  const artworkPath = props.artworkPath;
  const playIcon = isPlaying ? "pause.fill" : "play.fill";
  // Match the app's accent: green-500 primary CTA for play/pause,
  // indigo-300 (same as Notify pill + active sleep timer) for transport.
  const primaryColor = "#22c55e";
  const controlColor = "#a5b4fc";

  // Centered icon button: Image child inside a square frame
  const btn = (target: string, icon: string, size: number, pad: number = 14, color: string = controlColor) => (
    <Button target={target}>
      <Image
        systemName={icon}
        size={size}
        color={color}
        modifiers={[frame({ width: size + pad, height: size + pad, alignment: "center" })]}
      />
    </Button>
  );

  const controls = (
    <HStack spacing={18} alignment="center">
      {btn("skipBack", "gobackward.15", 20)}
      {btn("playPause", playIcon, 26, 14, primaryColor)}
      {btn("skipForward", "goforward.30", 20)}
      {btn("nextTrack", "forward.end.fill", 18)}
    </HStack>
  );

  const compactControls = (
    <HStack spacing={10} alignment="center">
      {btn("skipBack", "gobackward.15", 16, 8)}
      {btn("playPause", playIcon, 20, 8, primaryColor)}
      {btn("skipForward", "goforward.30", 16, 8)}
      {btn("nextTrack", "forward.end.fill", 14, 8)}
    </HStack>
  );

  const bannerArtwork = artworkPath ? (
    <Image
      uiImage={artworkPath}
      modifiers={[
        resizable(),
        aspectRatio({ contentMode: "fill" }),
        frame({ width: 52, height: 52 }),
        clipped(),
        cornerRadius(8),
      ]}
    />
  ) : (
    <Image
      systemName="headphones"
      size={34}
      color="#a5b4fc"
      modifiers={[frame({ width: 52, height: 52, alignment: "center" })]}
    />
  );

  const expandedArtwork = artworkPath ? (
    <Image
      uiImage={artworkPath}
      modifiers={[
        resizable(),
        aspectRatio({ contentMode: "fill" }),
        frame({ width: 36, height: 36 }),
        clipped(),
        cornerRadius(6),
        padding({ leading: 8 }),
      ]}
    />
  ) : (
    <Image
      systemName="headphones"
      size={26}
      color="#a5b4fc"
      modifiers={[frame({ width: 36, height: 36, alignment: "center" }), padding({ leading: 8 })]}
    />
  );

  return {
    banner: (
      <VStack spacing={10} modifiers={[padding({ all: 14 })]}>
        <HStack spacing={12}>
          {bannerArtwork}
          <VStack spacing={2} alignment="leading">
            <Text modifiers={[font({ size: 10 }), foregroundColor("#64748b")]}>
              {isPlaying ? "NOW PLAYING" : "PAUSED"}
            </Text>
            <Text modifiers={[font({ size: 14, weight: "semibold" }), lineLimit(1)]}>
              {title}
            </Text>
            <Text modifiers={[font({ size: 12 }), foregroundColor("#94a3b8"), lineLimit(1)]}>
              {podcast}
            </Text>
          </VStack>
          <Spacer />
        </HStack>
        {controls}
      </VStack>
    ),
    // SF Symbols only in compact/minimal — the Dynamic Island's out-of-process
    // rendering budget is too small to load a uiImage reliably at this size.
    compactLeading: <Image systemName="headphones" size={16} color="#a5b4fc" />,
    compactTrailing: <Image systemName={playIcon} size={14} color="#a5b4fc" />,
    minimal: <Image systemName={playIcon} size={14} color="#a5b4fc" />,
    expandedLeading: expandedArtwork,
    expandedTrailing: (
      <Text modifiers={[font({ size: 10 }), foregroundColor("#64748b"), padding({ trailing: 8 })]}>
        {isPlaying ? "Playing" : "Paused"}
      </Text>
    ),
    expandedCenter: (
      <VStack spacing={1} alignment="leading" modifiers={[padding({ leading: 4, trailing: 4 })]}>
        <Text modifiers={[font({ size: 13, weight: "semibold" }), lineLimit(1)]}>
          {title}
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundColor("#94a3b8"), lineLimit(1)]}>
          {podcast}
        </Text>
      </VStack>
    ),
    expandedBottom: (
      <HStack alignment="center" modifiers={[padding({ bottom: 4 })]}>
        <Spacer />
        {compactControls}
        <Spacer />
      </HStack>
    ),
  };
}

export default createLiveActivity<NowPlayingActivityProps>(
  "NowPlayingActivity",
  NowPlayingActivity,
);
