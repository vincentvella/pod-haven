import { cn } from "@/utils/cn";
import {
  Platform,
  Text as NativeText,
  type TextProps as NativeTextProps,
} from "react-native";
import { cva } from "class-variance-authority";

export interface TextProps extends NativeTextProps {
  type?: "heading" | "title" | "subtitle" | "body";
}

const text = cva([], {
  variants: {
    type: {
      heading: ["text-[28px]", "leading-[34px]", "font-semibold", "text-ink"],
      title: ["text-base", "font-medium", "text-ink"],
      subtitle: ["text-sm", "text-faint"],
      body: ["text-[15px]", "leading-[21px]", "text-soft"],
    },
  },
  defaultVariants: {
    type: "body",
  },
});

const rounded = Platform.select({ ios: { fontFamily: "ui-rounded" } });

export function Text({ type, className, style, ...props }: TextProps) {
  return (
    <NativeText
      accessibilityRole={type === "heading" ? "header" : undefined}
      {...props}
      style={type === "heading" ? [rounded, style] : style}
      className={cn(text({ type }), className)}
    />
  );
}
