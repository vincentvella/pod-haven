import { TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColors } from "@/services/theme/useColors";
import { IconButton } from "./IconButton";

type Props = {
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  onClear: () => void;
  onSubmit?: () => void;
};

export function SearchField({ placeholder, value, onChange, onClear, onSubmit }: Props) {
  const colors = useColors();
  return (
    <View className="flex-row items-center bg-raised rounded-xl pl-3 min-h-[48px] gap-2">
      <Ionicons name="search" color={colors.faint} size={18} />
      <TextInput
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.faint}
        className="flex-1 text-ink text-base leading-5 py-3"
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        returnKeyType="search"
        autoCorrect={false}
      />
      {value.length > 0 && <IconButton icon="close-circle" label="Clear search" size={18} onPress={onClear} />}
    </View>
  );
}
