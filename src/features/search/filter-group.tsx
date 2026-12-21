import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
type FilterGroupProps = {
  id: string;
  label: string;
  children: ReactNode;
};
export function FilterGroup({ id, label, children }: FilterGroupProps) {
  return (
    <details open className="group/filter p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between">
        <h3
          id={`filtro-${id}`}
          tabIndex={-1}
          className="scroll-mt-24 text-title-md"
        >
          {label}
        </h3>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="group-open/filter:rotate-180"
        />
      </summary>
      <div className="mt-3 grid gap-3">{children}</div>
    </details>
  );
}
