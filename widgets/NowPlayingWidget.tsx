import { createWidget, type WidgetEnvironment } from "expo-widgets";
import { Circle, HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  aspectRatio,
  clipped,
  cornerRadius,
  font,
  foregroundColor,
  frame,
  lineLimit,
  padding,
  resizable,
} from "@expo/ui/swift-ui/modifiers";

export type NowPlayingProps = {
  title: string;
  podcast: string;
  isPlaying: boolean;
  artworkPath?: string;
};

function NowPlayingWidget(props: NowPlayingProps, env: WidgetEnvironment) {
  "widget";

  const isPlaying = !!props.isPlaying;
  const isSmall = env.widgetFamily === "systemSmall";
  // Copied from constants/palette.js: widgets can't import app code
  const dark = env.colorScheme === "dark";
  const faint = dark ? "#abb2a8" : "#4f574d";
  const doorway = isPlaying ? (dark ? "#f7c752" : "#f5bd3d") : (dark ? "#4a5249" : "#c3c9be");
  const size = isSmall ? 52 : 96;

  const artwork = props.artworkPath ? (
    <Image
      uiImage={props.artworkPath}
      modifiers={[
        resizable(),
        aspectRatio({ contentMode: "fill" }),
        frame({ width: size, height: size }),
        clipped(),
        cornerRadius(isSmall ? 8 : 12),
      ]}
    />
  ) : null;

  const words = (
    <VStack spacing={3} alignment="leading">
      <HStack spacing={5}>
        <Circle modifiers={[foregroundColor(doorway), frame({ width: 10, height: 10 })]} />
        <Text modifiers={[font({ size: 12 }), foregroundColor(faint)]}>
          {isPlaying ? "Playing" : "Paused"}
        </Text>
      </HStack>
      <Text modifiers={[font({ size: isSmall ? 14 : 16, weight: "semibold" }), lineLimit(isSmall ? 2 : 3)]}>
        {props.title ?? "Nothing playing"}
      </Text>
      <Text modifiers={[font({ size: 12 }), foregroundColor(faint), lineLimit(1)]}>
        {props.podcast ?? "Podpocket"}
      </Text>
    </VStack>
  );

  if (isSmall) {
    return (
      <VStack spacing={6} alignment="leading" modifiers={[padding({ all: 4 })]}>
        {artwork}
        <Spacer />
        {words}
      </VStack>
    );
  }
  return (
    <HStack spacing={14} modifiers={[padding({ all: 4 })]}>
      {artwork}
      {words}
      <Spacer />
    </HStack>
  );
}

export default createWidget<NowPlayingProps>("NowPlayingWidget", NowPlayingWidget);
