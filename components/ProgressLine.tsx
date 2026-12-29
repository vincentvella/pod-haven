import { View } from "react-native";

export function ProgressLine({ value }: { value: number }) {
  const percent = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <View className="h-1 rounded-full bg-raised overflow-hidden">
      <View className="h-1 rounded-full bg-moss" style={{ width: `${percent}%` }} />
    </View>
  );
}
