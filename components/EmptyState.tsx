import { type ReactNode } from "react";
import { View } from "react-native";
import { Birdhouse } from "./Birdhouse";
import { Text } from "./Text";

type Props = { title: string; message?: string; children?: ReactNode };

export function EmptyState({ title, message, children }: Props) {
  return (
    <View className="items-center px-8 pt-16 gap-2">
      <Birdhouse size={96} />
      <Text type="title" className="text-center text-xl mt-4">{title}</Text>
      {!!message && <Text className="text-center">{message}</Text>}
      {children && <View className="mt-4">{children}</View>}
    </View>
  );
}
