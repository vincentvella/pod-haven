import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { BottomSheetModalProvider, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { Pressable } from "@/components/Pressable";
import { Sheet, type SheetRef } from "@/components/Sheet";
import { Text } from "@/components/Text";

type Action = {
  label: string;
  onPress: () => void | Promise<void>;
  destructive?: boolean;
};

type SheetOptions = {
  title: string;
  message?: string;
  actions: Action[];
};

const ActionSheetContext = createContext<{ show: (options: SheetOptions) => void }>({ show: () => {} });

export function useActionSheet() {
  return useContext(ActionSheetContext);
}

function ActionSheetInner({ children }: { children: ReactNode }) {
  const sheet = useRef<SheetRef>(null);
  const [options, setOptions] = useState<SheetOptions>({ title: "", actions: [] });
  const { bottom } = useSafeAreaInsets();

  const show = useCallback((next: SheetOptions) => {
    setOptions(next);
    sheet.current?.present();
  }, []);
  const hide = () => sheet.current?.dismiss();

  return (
    <ActionSheetContext.Provider value={{ show }}>
      {children}
      <Sheet ref={sheet}>
        <BottomSheetScrollView contentContainerStyle={{ paddingBottom: bottom + 16, paddingHorizontal: 20 }}>
          <View className="pt-1 pb-3 gap-1">
            <Text type="title" accessibilityRole="header" numberOfLines={3}>{options.title}</Text>
            {!!options.message && <Text type="subtitle">{options.message}</Text>}
          </View>
          {options.actions.map((action) => (
            <Pressable
              key={action.label}
              onPress={() => { hide(); action.onPress(); }}
              accessibilityRole="button"
              className="min-h-[52px] py-3 justify-center border-t border-line"
            >
              <Text type="title" className={action.destructive ? "text-danger" : ""}>{action.label}</Text>
            </Pressable>
          ))}
          <View className="mt-3">
            <Button label="Cancel" onPress={hide} />
          </View>
        </BottomSheetScrollView>
      </Sheet>
    </ActionSheetContext.Provider>
  );
}

export function ActionSheetProvider({ children }: { children: ReactNode }) {
  return (
    <BottomSheetModalProvider>
      <ActionSheetInner>{children}</ActionSheetInner>
    </BottomSheetModalProvider>
  );
}
