import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors } from "@/services/theme/useColors";
import { type IconName } from "./IconButton";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

type Props = {
  label: string;
  icon?: IconName;
  selected?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
};

export function Chip({ label, icon, selected = false, accessibilityLabel, onPress }: Props) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      className={`flex-row items-center gap-2 min-h-[36px] rounded-lg px-3 py-1.5 ${selected ? "bg-moss" : "bg-raised"}`}
    >
      {icon && <Ionicons name={icon} size={16} color={selected ? colors.onmoss : colors.soft} />}
      <Text className={`text-sm font-medium ${selected ? "text-onmoss" : "text-ink"}`} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
