"use client";
import { useId } from "react";
import type { ComponentProps } from "react";

export type InputProps = Omit<
  ComponentProps<"input">,
  "type" | "aria-invalid"
> & {
  name: string;
  label: string;
  type?: "text" | "search" | "email" | "password" | "tel" | "number" | "url";
  hint?: string;
  error?: string;
};

export function Input({
  id: explicitId,
  label,
  hint,
  error: validationError,
  type = "text",
  className = "",
  "aria-describedby": description,
  ...props
}: InputProps) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  const error = props.disabled ? undefined : validationError;
  const describedBy = [
    description,
    hint && `${generatedId}-hint`,
    error && `${generatedId}-error`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`relative grid min-w-0 content-start gap-2 ${className}`}>
      <label className="text-label-lg" htmlFor={id}>
        {label}
      </label>
      <input
        {...props}
        id={id}
        type={type}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : undefined}
        className="min-h-11 w-full min-w-0 rounded-control border border-outline-control bg-surface px-3 py-2 text-body-lg text-on-surface placeholder:text-on-surface-variant enabled:hover:border-on-surface disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled enabled:aria-invalid:border-error-text md:text-body-md"
      />
      {hint && (
        <p
          className="text-body-sm text-on-surface-variant"
          id={`${generatedId}-hint`}
        >
          {hint}
        </p>
      )}
      <p
        className="text-body-sm text-error-text empty:sr-only"
        id={`${generatedId}-error`}
        aria-live="polite"
      >
        {error}
      </p>
    </div>
  );
}
