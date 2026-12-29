import { View } from "react-native";
import { Image } from "./Image";
import { Birdhouse } from "./Birdhouse";
import { useColors } from "@/services/theme/useColors";

type Props = {
  uri: string | null | undefined;
  size: number;
  /** Changes when a list reuses this row, so the last show's picture doesn't linger. */
  recyclingKey?: string;
};

/** A show's artwork, or a birdhouse when it has none. Decorative: the title is always beside it. */
export function Artwork({ uri, size, recyclingKey }: Props) {
  const colors = useColors();
  const radius = Math.min(20, Math.max(8, size * 0.12));
  return (
    <View
      accessible={false}
      className="bg-raised items-center justify-center overflow-hidden"
      style={{ width: size, height: size, borderRadius: radius }}
    >
      <Birdhouse size={size * 0.5} color={colors.faint} hole={colors.raised} />
      {!!uri && (
        <Image
          source={uri}
          recyclingKey={recyclingKey ?? uri}
          contentFit="cover"
          transition={150}
          style={{ position: "absolute", width: size, height: size }}
        />
      )}
      {/* An edge, so white artwork doesn't melt into a light page */}
      <View className="absolute inset-0 border border-ink/10" style={{ borderRadius: radius }} />
    </View>
  );
}
