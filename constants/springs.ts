import { WithSpringConfig } from "react-native-reanimated";

export const spring = {
  enter: { damping: 40, stiffness: 250 } satisfies WithSpringConfig,
  exit:  { damping: 30, stiffness: 200 } satisfies WithSpringConfig,
};
