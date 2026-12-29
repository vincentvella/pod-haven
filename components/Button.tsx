import { ActivityIndicator } from "react-native";
import { useColors } from "@/services/theme/useColors";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

type Props = {
  label: string;
  onPress: () => void;
  kind?: "primary" | "plain" | "danger";
  busy?: boolean;
};

const BOX = { primary: "bg-moss", plain: "bg-raised", danger: "bg-raised" };
const LABEL = { primary: "text-onmoss", plain: "text-ink", danger: "text-danger" };

export function Button({ label, onPress, kind = "plain", busy }: Props) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onPress}
      className={`min-h-[48px] rounded-xl px-5 py-3 items-center justify-center ${BOX[kind]}`}
    >
      {busy ? (
        <ActivityIndicator color={kind === "primary" ? colors.onmoss : colors.soft} />
      ) : (
        <Text type="title" className={`text-center ${LABEL[kind]}`}>{label}</Text>
      )}
    </Pressable>
  );
}
