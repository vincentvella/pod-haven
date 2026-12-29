import Svg, { Circle, Path } from "react-native-svg";
import { useColors } from "@/services/theme/useColors";
import palette from "@/constants/palette";

/** The app's mark, same shape as the icon. Stands in for missing artwork and empty screens. */
export function Birdhouse({ size, color, hole }: { size: number; color?: string; hole?: string }) {
  const colors = useColors();
  const house = color ?? colors.moss;
  const light = hole ?? colors.glow;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d="M24 38 L50 18 L76 38 L72 86 Q71.5 91 66 91 H34 Q28.5 91 28 86 Z" fill={house} />
      <Path d="M12 45 L50 14 L88 45" stroke={house} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={50} cy={54} r={20} fill={light} />
      <Path d="M40 50.5 V57.5 M50 44 V64 M60 48 V60" stroke={color ?? palette.light.moss} strokeWidth={6.5} strokeLinecap="round" />
      <Path d="M42 82.5 H58" stroke={light} strokeWidth={6.5} strokeLinecap="round" />
    </Svg>
  );
}
