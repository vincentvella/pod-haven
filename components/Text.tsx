import { cn } from "@/utils/cn";
import {
  Text as NativeText,
  type TextProps as NativeTextProps,
} from "react-native";
import { cva } from "class-variance-authority";

export interface TextProps extends NativeTextProps {
  type?: "heading" | "title" | "subtitle" | "body";
}

const text = cva(["text-white"], {
  variants: {
    type: {
      heading: ["text-2xl", "font-bold"],
      title: ["text-base", "font-semibold"],
      subtitle: ["text-sm", "text-gray-400"],
      body: ["text-sm", "text-gray-300"],
    },
  },
  defaultVariants: {
    type: "body",
  },
});

export function Text({ type, className, ...props }: TextProps) {
  return (
    <NativeText
      {...props}
      className={cn(text({ type }), className)}
    />
  );
}
