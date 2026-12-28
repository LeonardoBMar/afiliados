import { sameDesktopItems } from "./desktop-revision";
import type { DesktopCompositionItem } from "./desktop-composition";
import type { Catalog } from "./schemas";

type Disk = Pick<
  Extract<Catalog["models"][number], { role: "storage" }>,
  "id" | "role" | "subcategory" | "capacityGb" | "capacitySource"
>;

// A única substituição demonstrada aqui é armazenamento de mesmo tipo e capacidade documentada.
export function classifyHardware(
  desktop: readonly DesktopCompositionItem[],
  disks: readonly Disk[],
  parts: readonly DesktopCompositionItem[],
) {
  if (!desktop.length || desktop.length !== parts.length) return "goal";
  if (sameDesktopItems(desktop, parts)) return "exact";
  function fixed(items: readonly DesktopCompositionItem[]) {
    return items.filter((item) => item.role !== "storage");
  }
  if (!sameDesktopItems(fixed(desktop), fixed(parts))) return "goal";
  function storage(items: readonly DesktopCompositionItem[]) {
    return items
      .filter((item) => item.role === "storage")
      .map(({ modelId, quantity }) => {
        const disk = disks.find((item) => item.id === modelId);
        return disk?.capacitySource && disk.capacityGb
          ? [disk.subcategory, disk.capacityGb, quantity].join(":")
          : undefined;
      })
      .sort();
  }
  const left = storage(desktop);
  const right = storage(parts);
  return left.every((value, index) => value && value === right[index])
    ? "similar"
    : "goal";
}
