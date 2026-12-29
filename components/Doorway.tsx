import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors } from "@/services/theme/useColors";
import palette from "@/constants/palette";

type Props = {
  size: number;
  /** The light is on: something is playing. */
  lit?: boolean;
  icon?: "play" | "pause";
};

/** The birdhouse's round entrance, lit yellow while something plays. */
export function Doorway({ size, lit = false, icon }: Props) {
  const colors = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: lit ? colors.glow : colors.hole,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {icon && (
        <Ionicons
          name={icon}
          size={size * 0.48}
          color={lit ? palette.light.ink : palette.dark.ink}
          style={icon === "play" ? { marginLeft: size * 0.05 } : undefined}
        />
      )}
    </View>
  );
}
