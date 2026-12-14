import type { ComponentProps } from "react";

const toneClasses = {
  primary:
    "border border-transparent bg-primary text-on-primary enabled:hover:bg-primary-hover",
  neutral:
    "border border-outline-control bg-secondary text-on-secondary enabled:hover:border-on-surface enabled:hover:bg-surface-container-high",
  danger:
    "border border-error-text text-error-text enabled:hover:border-error enabled:hover:bg-error enabled:hover:text-on-error",
};

const sizeClasses = {
  sm: "min-h-9 gap-1.5 px-3 py-2 text-label-md",
  md: "min-h-11 gap-2 px-4 py-2 text-label-lg",
  lg: "min-h-12 gap-2 px-6 py-3 text-label-lg",
};

export type ButtonProps = ComponentProps<"button"> & {
  tone?: keyof typeof toneClasses;
  size?: keyof typeof sizeClasses;
};

export function Button({
  type = "button",
  tone = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`inline-flex items-center justify-center rounded-control disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled motion-safe:transition-transform motion-safe:duration-state-change motion-safe:ease-ui motion-safe:enabled:active:scale-95 ${toneClasses[tone]} ${sizeClasses[size]} ${className}`}
    />
  );
}
