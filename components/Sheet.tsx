import { forwardRef, useCallback, type ReactNode } from "react";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { useColors } from "@/services/theme/useColors";

export type SheetRef = BottomSheetModal;

type Props = {
  children: ReactNode;
  /** Leave out to fit the content. */
  snapPoints?: string[];
  /** Called with true once the sheet has finished opening, and false when it closes. */
  onOpen?: (open: boolean) => void;
};

export const Sheet = forwardRef<BottomSheetModal, Props>(function Sheet({ children, snapPoints, onOpen }, ref) {
  const colors = useColors();
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.45} />
    ),
    [],
  );
  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      onChange={(index) => onOpen?.(index >= 0)}
      enableDynamicSizing={!snapPoints}
      enablePanDownToClose
      // Otherwise VoiceOver reads the whole sheet as one block
      accessible={false}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.page }}
      handleIndicatorStyle={{ backgroundColor: colors.faint }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      {children}
    </BottomSheetModal>
  );
});
