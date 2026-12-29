import { forwardRef, useEffect, useState } from "react";
import { View } from "react-native";
import { BottomSheetView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button } from "@/components/Button";
import { Pressable } from "@/components/Pressable";
import { Sheet, SheetRef } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { useColors } from "@/services/theme/useColors";
import { formatTime } from "@/utils/time";
import { setSleepTimer, sleepIn, useSleepTimer } from "./sleepTimer";

const PRESETS = [15, 30, 45, 60];

/** "14:59" left, "End" for the end of the episode, or null when off. */
export function useSleepLabel() {
  const timer = useSleepTimer();
  const [, tick] = useState(0);
  useEffect(() => {
    if (timer.mode !== "timer") return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [timer]);
  if (timer.mode === "off") return null;
  return timer.mode === "endOfEpisode" ? "End" : formatTime((timer.endsAt - Date.now()) / 1000);
}

function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className="flex-row items-center justify-between min-h-[48px] py-3 border-b border-line"
    >
      <Text type="title">{label}</Text>
      {selected && <Ionicons name="checkmark" color={colors.moss} size={20} />}
    </Pressable>
  );
}

export const SleepTimerSheet = forwardRef<SheetRef>(function SleepTimerSheet(_, ref) {
  const { bottom } = useSafeAreaInsets();
  const timer = useSleepTimer();
  const close = () => {
    if (ref && "current" in ref) ref.current?.dismiss();
  };
  return (
    <Sheet ref={ref}>
      <BottomSheetView style={{ paddingHorizontal: 20, paddingBottom: bottom + 16, paddingTop: 8 }}>
        <Text type="heading" className="mb-2">Sleep timer</Text>
        {PRESETS.map((m) => (
          <Option
            key={m}
            label={`${m} minutes`}
            selected={timer.mode === "timer" && timer.minutes === m}
            onPress={() => { sleepIn(m); close(); }}
          />
        ))}
        <Option
          label="End of episode"
          selected={timer.mode === "endOfEpisode"}
          onPress={() => { setSleepTimer({ mode: "endOfEpisode" }); close(); }}
        />
        {timer.mode !== "off" && (
          <View className="mt-4">
            <Button label="Turn off" onPress={() => { setSleepTimer({ mode: "off" }); close(); }} />
          </View>
        )}
      </BottomSheetView>
    </Sheet>
  );
});
