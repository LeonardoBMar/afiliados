import { normalizeConnectivityLabel } from "./desktop-connectivity-schema";
import type { DesktopRevision } from "./desktop-composition";
import type {
  DesktopConnectivityEvidence,
  DesktopExternalPortKind,
} from "./desktop-connectivity-schema";

const portLabels: Record<DesktopExternalPortKind, string> = {
  "usb-a": "USB-A",
  "usb-c": "USB-C",
  hdmi: "HDMI",
  displayport: "DisplayPort",
  dvi: "DVI",
  vga: "VGA",
  rj45: "RJ45",
  "audio-3.5mm": "Áudio 3,5 mm",
  "optical-spdif": "S/PDIF óptico",
  ps2: "PS/2",
  thunderbolt: "Thunderbolt",
};

function portValues(entries: DesktopConnectivityEvidence[]) {
  const signatures = new Set<string>();
  const values = new Set<string>();
  for (const { ports } of entries) {
    if (ports?.state === "absent") return [];
    if (ports?.state !== "present") continue;
    const keys = ports.items.map(({ kind, location, quantity, standard }) => {
      values.add(portLabels[kind]);
      return JSON.stringify([
        kind,
        location,
        quantity,
        normalizeConnectivityLabel(standard),
      ]);
    });
    signatures.add(JSON.stringify(keys.sort()));
  }
  return signatures.size === 1 ? [...values].sort() : [];
}

function confirmed(
  entries: DesktopConnectivityEvidence[],
  field: "wifi" | "bluetooth" | "ethernet",
) {
  const specifications = new Set<number | string>();
  let present = false;
  for (const entry of entries) {
    const fact = entry[field];
    if (!fact) continue;
    if (fact.state === "absent") return false;
    if (fact.state !== "present") continue;
    present = true;
    if ("speed" in fact && fact.speed) specifications.add(fact.speed.value);
    if ("standard" in fact) {
      const label = normalizeConnectivityLabel(fact.standard);
      if (label) specifications.add(label);
    }
  }
  return present && specifications.size <= 1;
}

export function desktopConnectivityValues({
  desktopId,
  revision,
  connectivity,
}: DesktopRevision): string[] {
  if (!connectivity) return [];
  const entries = Array.isArray(connectivity) ? connectivity : [connectivity];
  const exact = entries.filter(
    (item) =>
      item.desktopId === desktopId &&
      item.revision === revision &&
      item.scope === "exact-revision",
  );
  const values = [];
  if (confirmed(exact, "wifi")) values.push("Wi-Fi");
  if (confirmed(exact, "bluetooth")) values.push("Bluetooth");
  if (confirmed(exact, "ethernet")) values.push("Ethernet");
  return [...values, ...portValues(exact)];
}
