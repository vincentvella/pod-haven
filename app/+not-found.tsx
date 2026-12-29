import { router, Stack } from "expo-router";
import { View } from "react-native";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";

export default function NotFoundScreen() {
  return (
    <View className="flex-1 bg-page">
      <Stack.Screen options={{ title: "" }} />
      <EmptyState title="Nothing lives at this address">
        <Button label="Go to your queue" onPress={() => router.replace("/(tabs)/your-queue")} />
      </EmptyState>
    </View>
  );
}
