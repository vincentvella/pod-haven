import { useWindowDimensions } from "react-native";

/** Side padding that keeps lists at a readable width on iPad. */
export function usePagePadding(maxWidth = 720) {
  const { width } = useWindowDimensions();
  return Math.max(16, (width - maxWidth) / 2);
}
