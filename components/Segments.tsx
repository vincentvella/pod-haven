import { View } from "react-native";
import { Pressable } from "./Pressable";
import { Text } from "./Text";

type Props<T> = {
  options: readonly T[];
  value: T;
  format: (option: T) => string;
  onChange: (option: T) => void;
};

/** Wraps onto a second line instead of squeezing when the text is large. */
export function Segments<T extends string | number>({ options, value, format, onChange }: Props<T>) {
  return (
    <View className="flex-row flex-wrap bg-raised rounded-xl p-1">
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={format(option)}
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            className={`grow min-h-[36px] px-2 py-1 rounded-lg items-center justify-center ${selected ? "bg-moss" : ""}`}
          >
            <Text className={`text-sm font-medium ${selected ? "text-onmoss" : "text-soft"}`}>
              {format(option)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
