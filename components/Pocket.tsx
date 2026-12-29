import Svg, { Path } from "react-native-svg";
import { useColors } from "@/services/theme/useColors";

/** The app's mark, same shape as the icon. Stands in for missing artwork and empty screens. */
export function Pocket({ size, color, wave }: { size: number; color?: string; wave?: string }) {
  const colors = useColors();
  const hem = color ?? colors.glow;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d="M4 6 H96 L95 21.4 H5 Z" fill={hem} stroke={hem} strokeWidth={4} strokeLinejoin="round" />
      <Path
        d="M6.8 27.4 H93.2 L90.5 76.3 Q89.8 83.2 82.6 85.8 L56 95.3 Q50 97.3 44 95.3 L17.4 85.8 Q10.2 83.2 9.5 76.3 Z"
        fill={color ?? colors.moss}
      />
      <Path
        d="M24 51 V64 M41.4 39.1 V75.9 M58.6 45.6 V69.4 M76 53.2 V61.8"
        stroke={wave ?? colors.page}
        strokeWidth={11}
        strokeLinecap="round"
      />
    </Svg>
  );
}
