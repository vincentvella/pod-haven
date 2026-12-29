import Svg, { Circle, Path } from "react-native-svg";
import { useColors } from "@/services/theme/useColors";

/** The app's mark, same shape as the icon. Stands in for missing artwork and empty screens. */
export function Birdhouse({ size, color, hole }: { size: number; color?: string; hole?: string }) {
  const colors = useColors();
  const house = color ?? colors.moss;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d="M22 40 L50 17 L78 40 V86 Q78 92 72 92 H28 Q22 92 22 86 Z" fill={house} />
      <Path d="M10 47 L50 13 L90 47" stroke={house} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={50} cy={57} r={15} fill={hole ?? colors.glow} />
      <Circle cx={50} cy={82} r={3.5} fill={hole ?? colors.glow} />
    </Svg>
  );
}
