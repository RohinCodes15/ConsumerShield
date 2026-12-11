import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "dark" | "soft" | "ghost";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  primary: "bg-shield text-white hover:bg-shield-hover",
  dark: "bg-night text-white hover:bg-night-hover",
  soft: "bg-canvas text-ink hover:bg-line",
  ghost: "text-ink hover:bg-canvas",
};

const SIZE: Record<Size, string> = {
  sm: "h-[34px] px-3 text-sm",
  md: "h-[43px] px-4 text-base",
  lg: "h-[51px] px-5 text-base",
};

type Props = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function buttonClass(variant: Variant = "dark", size: Size = "md"): string {
  return `inline-flex items-center justify-center rounded-md font-normal whitespace-nowrap transition-[color,background-color,transform] duration-300 ease-ramp active:scale-[0.98] ${VARIANT[variant]} ${SIZE[size]}`;
}

export function Button({ variant, size, className = "", ...rest }: Props) {
  return <Link {...rest} className={`${buttonClass(variant, size)} ${className}`} />;
}
