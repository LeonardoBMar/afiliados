import type { KeyboardEvent, MouseEvent } from "react";

export function offerActivation(activate: (() => void) | undefined) {
  return {
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.key === "Enter" && event.repeat) event.preventDefault();
    },
    onClick(event: MouseEvent<HTMLButtonElement>) {
      if (event.detail <= 1) activate?.();
    },
  };
}
