import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANT = {
  primary: "bg-shield text-white hover:bg-shield-hover",
  soft: "bg-canvas text-ink hover:bg-line",
  light: "bg-white text-ink hover:bg-canvas",
};

const SIZE = {
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-base",
  lg: "h-[52px] px-5 text-base",
};

export type ButtonVariant = keyof typeof VARIANT;
export type ButtonSize = keyof typeof SIZE;

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md transition-[background-color,transform] duration-200 active:scale-[0.98] ${VARIANT[variant]} ${SIZE[size]}`;
}

/** A link styled as a button. Use `buttonClass` for real <button> elements. */
export function Button({ variant, size, className = "", ...rest }: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <Link {...rest} className={`${buttonClass(variant, size)} ${className}`} />;
}
