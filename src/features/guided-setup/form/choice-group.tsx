"use client";
import { Check } from "lucide-react";
import { useId } from "react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
type ChoiceProps<T extends string> = {
  title: string;
  name: string;
  options: Record<T, { label: string; icon: LucideIcon; description?: string }>;
  selected?: T;
  onChoose: (value: T) => void;
  error?: string;
  onBlur?: () => void;
  children?: ReactNode;
};
export function ChoiceGroup<T extends string>({
  title,
  name,
  options,
  selected,
  onChoose,
  error,
  onBlur,
  children,
}: ChoiceProps<T>) {
  const id = useId();
  const invalid = Boolean(error) || undefined;
  const values = Object.keys(options) as T[];
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3">
        <h2 className="text-title-md">{title}</h2>
      </legend>
      <div
        className={`grid ${values.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"} gap-1 rounded-lg border border-outline-control bg-surface-container-low p-1 inset-shadow-specular`}
      >
        {values.map((option, index) => {
          const { label, icon: Icon } = options[option];
          const description = options[option].description
            ? `${id}-${option}`
            : undefined;
          return (
            <label
              key={option}
              data-invalid={invalid}
              className="relative flex min-h-12 min-w-0 cursor-pointer scroll-mt-28 flex-wrap items-center justify-center gap-gutter-xs rounded-control border border-transparent px-2 py-2.5 text-center text-label-md text-on-surface-variant hover:bg-surface-container has-checked:border-primary has-checked:bg-secondary has-checked:text-on-secondary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-info data-invalid:border-error-text sm:gap-gutter-sm"
            >
              <input
                {...radioProps(option, index, selected)}
                name={name}
                onChange={() => onChoose(option)}
                onBlur={onBlur}
                aria-describedby={
                  [invalid && id, description].filter(Boolean).join(" ") ||
                  undefined
                }
                className="sr-only scroll-mt-28"
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible"))
                    event.currentTarget
                      .closest("label")
                      ?.scrollIntoView?.({ block: "nearest" });
                }}
              />
              <Icon size={16} aria-hidden="true" className="shrink-0" />
              {label}
              {selected === option && (
                <Check
                  size={14}
                  aria-hidden="true"
                  className="shrink-0 text-success"
                />
              )}
            </label>
          );
        })}
      </div>
      {values.some((key) => options[key].description) && (
        <div className="mt-3 grid grid-cols-2 gap-3 text-body-sm text-on-surface-variant">
          {values.map((option) => (
            <p key={option} id={`${id}-${option}`}>
              {options[option].description}
            </p>
          ))}
        </div>
      )}

      {children}
      {error && (
        <p id={id} className="mt-2 text-body-sm text-error-text">
          {error}
        </p>
      )}
    </fieldset>
  );
}
export function radioProps<T extends string>(
  value: T,
  index: number,
  selected?: T,
) {
  const checked = value === selected;
  const tabStop = selected === undefined ? index === 0 : checked;
  return { type: "radio", value, checked, tabIndex: tabStop ? 0 : -1 } as const;
}
