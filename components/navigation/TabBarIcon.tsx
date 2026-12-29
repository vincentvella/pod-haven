import Ionicons from "@expo/vector-icons/Ionicons";
import { type ComponentProps } from "react";
import { type ColorValue } from "react-native";

type Props = Omit<ComponentProps<typeof Ionicons>, "color"> & {
  color?: ColorValue | null;
};

export function TabBarIcon({ color, ...rest }: Props) {
  return <Ionicons size={28} color={color as string | undefined} {...rest} />;
}
