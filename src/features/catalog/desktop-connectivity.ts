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

function exactEntries({ desktopId, revision, connectivity }: DesktopRevision) {
  if (!connectivity) return [];
  const entries = Array.isArray(connectivity) ? connectivity : [connectivity];
  return entries.filter(
    (item) =>
      item.desktopId === desktopId &&
      item.revision === revision &&
      item.scope === "exact-revision",
  );
}

type Field = "wifi" | "bluetooth" | "ethernet" | "ports";
function specification(fact: NonNullable<DesktopConnectivityEvidence[Field]>) {
  if ("items" in fact) {
    const keys = fact.items.map(({ kind, location, quantity, standard }) =>
      JSON.stringify([
        kind,
        location,
        quantity,
        normalizeConnectivityLabel(standard),
      ]),
    );
    return JSON.stringify(keys.sort());
  }
  if ("speed" in fact) return fact.speed?.value;
  if ("standard" in fact) return normalizeConnectivityLabel(fact.standard);
}

function resolveField<T extends Field>(
  entries: DesktopConnectivityEvidence[],
  field: T,
) {
  const specifications = new Set<string | number>();
  let confirmed: DesktopConnectivityEvidence[T] | undefined;
  for (const entry of entries) {
    const fact = entry[field];
    if (!fact || fact.state === "unknown") continue;
    if (confirmed && confirmed.state !== fact.state) return undefined;
    const detail = specification(fact);
    if (detail !== undefined) specifications.add(detail);
    if (!confirmed || detail !== undefined) confirmed = fact;
  }
  return specifications.size > 1 ? undefined : confirmed;
}

export function desktopConnectivityValues(revision: DesktopRevision): string[] {
  const exact = exactEntries(revision);
  const values = [];
  if (resolveField(exact, "wifi")?.state === "present") values.push("Wi-Fi");
  if (resolveField(exact, "bluetooth")?.state === "present")
    values.push("Bluetooth");
  if (resolveField(exact, "ethernet")?.state === "present")
    values.push("Ethernet");
  const ports = resolveField(exact, "ports");
  if (ports?.state !== "present") return values;
  const labels = new Set(ports.items.map(({ kind }) => portLabels[kind]));
  return [...values, ...[...labels].sort()];
}

const locations = { front: " (frente)", rear: " (traseira)", unspecified: "" };

function comparisonValue(fact: DesktopConnectivityEvidence[Field]) {
  if (!fact || fact.state === "unknown") return "Desconhecido";
  if (fact.state === "absent") return "Ausente";
  if ("items" in fact) {
    const ports = fact.items.map(({ quantity, kind, standard, location }) => {
      const name = [portLabels[kind], standard].filter(Boolean).join(" ");
      return `${quantity}× ${name}${locations[location]}`;
    });
    return ports.sort().join(", ");
  }
  if ("speed" in fact && fact.speed)
    return `${fact.speed.value} ${fact.speed.unit}`;
  if ("standard" in fact && fact.standard) return fact.standard;
  return "Presente";
}

export function desktopConnectivityComparison(revision: DesktopRevision) {
  const entries = exactEntries(revision);
  return {
    wifi: comparisonValue(resolveField(entries, "wifi")),
    bluetooth: comparisonValue(resolveField(entries, "bluetooth")),
    ethernet: comparisonValue(resolveField(entries, "ethernet")),
    ports: comparisonValue(resolveField(entries, "ports")),
  };
}
