import { useColorScheme } from "react-native";
import palette from "@/constants/palette";

/** The palette as plain colors, for icons, sheets and navigation, which don't take class names. */
export function useColors() {
  return useColorScheme() === "dark" ? palette.dark : palette.light;
}
