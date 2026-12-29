import { type ComponentProps } from "react";
import { type GestureResponderEvent } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors } from "@/services/theme/useColors";
import { Pressable } from "./Pressable";

export type IconName = ComponentProps<typeof Ionicons>["name"];

type Props = {
  icon: IconName;
  /** What VoiceOver says: the icon alone says nothing. */
  label: string;
  onPress?: (e: GestureResponderEvent) => void;
  color?: string;
  size?: number;
  disabled?: boolean;
};

/** An icon with a 44 point target, the smallest that is comfortable to tap. */
export function IconButton({ icon, label, onPress, color, size = 22, disabled }: Props) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className="w-11 h-11 items-center justify-center"
      style={{ opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={icon} size={size} color={color ?? colors.soft} />
    </Pressable>
  );
}
