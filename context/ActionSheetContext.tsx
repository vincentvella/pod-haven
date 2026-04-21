import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";

type Action = {
  label: string;
  onPress?: () => void | Promise<void>;
  destructive?: boolean;
  cancel?: boolean;
};

type SheetOptions = {
  title: string;
  message?: string;
  actions?: Action[];
};

type ActionSheetContextValue = {
  show: (options: SheetOptions) => void;
};

const ActionSheetContext = createContext<ActionSheetContextValue>({ show: () => {} });

export function useActionSheet() {
  return useContext(ActionSheetContext);
}

function ActionSheetInner({ children }: { children: React.ReactNode }) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [options, setOptions] = useState<SheetOptions>({ title: "" });
  const { bottom } = useSafeAreaInsets();

  const show = useCallback((opts: SheetOptions) => {
    setOptions(opts);
    sheetRef.current?.present();
  }, []);

  const hide = useCallback(() => {
    sheetRef.current?.dismiss();
  }, []);

  const primaryActions = options.actions?.filter((a) => !a.cancel) ?? [];
  const cancelAction = options.actions?.find((a) => a.cancel);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.55}
      />
    ),
    [],
  );

  return (
    <ActionSheetContext.Provider value={{ show }}>
      {children}
      <BottomSheetModal
        ref={sheetRef}
        enableDynamicSizing
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: "#0f172a" }}
        handleIndicatorStyle={{ backgroundColor: "#475569" }}
        animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
      >
        <BottomSheetView style={{ paddingBottom: bottom + 16, paddingHorizontal: 16 }}>
          <View className="items-center pt-1 pb-4">
            <Text type="title" className="text-center">
              {options.title}
            </Text>
            {!!options.message && (
              <Text type="subtitle" className="text-center mt-1">
                {options.message}
              </Text>
            )}
          </View>

          <View className="gap-2">
            {primaryActions.map((action, i) => (
              <Pressable
                key={i}
                onPress={() => { hide(); action.onPress?.(); }}
                className={`py-4 rounded-2xl items-center ${
                  action.destructive ? "bg-red-500/20" : "bg-slate-800"
                }`}
              >
                <Text
                  className={`font-semibold ${
                    action.destructive ? "text-red-400" : "text-white"
                  }`}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => { hide(); cancelAction?.onPress?.(); }}
              className="py-4 rounded-2xl items-center bg-slate-800/50 mt-1"
            >
              <Text className="text-gray-400 font-semibold">
                {cancelAction?.label ?? "Cancel"}
              </Text>
            </Pressable>
          </View>
        </BottomSheetView>
      </BottomSheetModal>
    </ActionSheetContext.Provider>
  );
}

export function ActionSheetProvider({ children }: { children: React.ReactNode }) {
  return (
    <BottomSheetModalProvider>
      <ActionSheetInner>{children}</ActionSheetInner>
    </BottomSheetModalProvider>
  );
}
