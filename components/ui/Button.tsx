import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "lg" | "md" | "sm";

const base =
  "inline-flex select-none items-center justify-center gap-1.5 rounded-2xl font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-bright";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-strong",
  secondary: "bg-brand-soft text-brand hover:bg-[#d9ebff]",
  ghost: "bg-field text-sub hover:bg-[#e8ebee]",
  danger: "bg-danger-soft text-danger hover:bg-[#ffe2e5]",
};

const sizes: Record<Size, string> = {
  lg: "h-14 px-5 text-[17px]",
  md: "h-12 px-4 text-base",
  sm: "h-9 rounded-xl px-3 text-sm",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = "primary",
  size = "lg",
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}
