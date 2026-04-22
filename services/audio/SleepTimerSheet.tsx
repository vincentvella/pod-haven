import { forwardRef, useImperativeHandle, useRef, useCallback } from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type SleepMode = "timer" | "endOfEpisode" | null;

export type SleepPickSelection =
  | { kind: "off" }
  | { kind: "timer"; minutes: number }
  | { kind: "endOfEpisode" };

export type SleepTimerSheetRef = {
  open: (args: { mode: SleepMode; remainingSeconds: number | null }) => void;
};

type Props = { onSelect: (sel: SleepPickSelection) => void };

const PRESETS = [15, 30, 45, 60] as const;

function formatMinutes(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

const SleepTimerSheet = forwardRef<SleepTimerSheetRef, Props>(({ onSelect }, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
  const { bottom } = useSafeAreaInsets();
  const currentRef = useRef<{ mode: SleepMode; remainingSeconds: number | null }>({
    mode: null,
    remainingSeconds: null,
  });

  useImperativeHandle(ref, () => ({
    open: (args) => {
      currentRef.current = args;
      requestAnimationFrame(() => sheetRef.current?.present());
    },
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.55} />
    ),
    [],
  );

  const pick = (sel: SleepPickSelection) => {
    sheetRef.current?.dismiss();
    onSelect(sel);
  };

  const { mode, remainingSeconds } = currentRef.current;
  const activeTimerMinutes =
    mode === "timer" && remainingSeconds !== null ? Math.ceil(remainingSeconds / 60) : null;

  return (
    <BottomSheetModal
      ref={sheetRef}
      enableDynamicSizing
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      <BottomSheetView style={{ paddingHorizontal: 16, paddingBottom: bottom + 16, paddingTop: 8 }}>
        <View className="flex-row items-center justify-between mb-3">
          <Text type="heading">Sleep Timer</Text>
          {mode === "timer" && remainingSeconds !== null ? (
            <Text type="subtitle" className="text-indigo-300 font-mono">
              {formatMinutes(remainingSeconds)}
            </Text>
          ) : mode === "endOfEpisode" ? (
            <Text type="subtitle" className="text-indigo-300">End of episode</Text>
          ) : null}
        </View>

        <View className="gap-2">
          {PRESETS.map((m) => {
            const isActive = activeTimerMinutes === m;
            return (
              <Pressable
                key={m}
                onPress={() => pick({ kind: "timer", minutes: m })}
                className={`flex-row items-center justify-between rounded-2xl px-4 py-3 ${
                  isActive ? "bg-indigo-500/30" : "bg-slate-800"
                }`}
              >
                <Text type="title" className={isActive ? "text-indigo-300" : ""}>
                  {m} minutes
                </Text>
                {isActive && <TabBarIcon name="checkmark" color="#a5b4fc" size={18} />}
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => pick({ kind: "endOfEpisode" })}
            className={`flex-row items-center justify-between rounded-2xl px-4 py-3 ${
              mode === "endOfEpisode" ? "bg-indigo-500/30" : "bg-slate-800"
            }`}
          >
            <Text type="title" className={mode === "endOfEpisode" ? "text-indigo-300" : ""}>
              End of episode
            </Text>
            {mode === "endOfEpisode" && <TabBarIcon name="checkmark" color="#a5b4fc" size={18} />}
          </Pressable>

          {mode !== null && (
            <Pressable
              onPress={() => pick({ kind: "off" })}
              className="flex-row items-center justify-center rounded-2xl px-4 py-3 bg-red-500/20 mt-2"
            >
              <Text type="title" className="text-red-400">Cancel timer</Text>
            </Pressable>
          )}
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
});

export default SleepTimerSheet;
