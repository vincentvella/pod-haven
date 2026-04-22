import { createWidget, type WidgetEnvironment } from "expo-widgets";
import { Text, VStack, HStack, Image, Spacer } from "@expo/ui/swift-ui";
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

export type NowPlayingProps = {
  title: string;
  podcast: string;
  isPlaying: boolean;
  artworkPath?: string;
};

function NowPlayingWidget(props: NowPlayingProps, env: WidgetEnvironment) {
  "widget";

  const title = props.title ?? "Nothing playing";
  const podcast = props.podcast ?? "PodHaven";
  const isPlaying = !!props.isPlaying;
  const artworkPath = props.artworkPath;
  const isSmall = env.widgetFamily === "systemSmall";

  const artworkModifiers = (size: number) => [
    resizable(),
    aspectRatio({ contentMode: "fill" }),
    frame({ width: size, height: size }),
    clipped(),
    cornerRadius(8),
  ];

  if (isSmall) {
    return (
      <VStack spacing={6} modifiers={[padding({ all: 12 })]} alignment="leading">
        {artworkPath ? (
          <Image uiImage={artworkPath} modifiers={artworkModifiers(44)} />
        ) : null}
        <Spacer />
        <Text modifiers={[font({ size: 10 }), foregroundColor("#64748b")]}>
          {isPlaying ? "NOW PLAYING" : "PAUSED"}
        </Text>
        <Text modifiers={[font({ size: 13, weight: "semibold" }), lineLimit(2)]}>
          {title}
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundColor("#94a3b8"), lineLimit(1)]}>
          {podcast}
        </Text>
      </VStack>
    );
  }

  return (
    <HStack spacing={10} modifiers={[padding({ all: 12 })]}>
      {artworkPath ? (
        <Image uiImage={artworkPath} modifiers={artworkModifiers(72)} />
      ) : null}
      <VStack spacing={2} alignment="leading">
        <Text modifiers={[font({ size: 10 }), foregroundColor("#64748b")]}>
          {isPlaying ? "NOW PLAYING" : "PAUSED"}
        </Text>
        <Text modifiers={[font({ size: 15, weight: "semibold" }), lineLimit(2)]}>
          {title}
        </Text>
        <Text modifiers={[font({ size: 12 }), foregroundColor("#94a3b8"), lineLimit(1)]}>
          {podcast}
        </Text>
      </VStack>
    </HStack>
  );
}

export default createWidget<NowPlayingProps>("NowPlayingWidget", NowPlayingWidget);
