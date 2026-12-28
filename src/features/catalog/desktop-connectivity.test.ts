import { expect, it } from "vitest";
import { createAtlasRevision, manualSource } from "@/mocks/desktop-revision";
import { desktopRevisionSchema } from "./desktop-composition";
import {
  desktopConnectivityComparison,
  desktopConnectivityValues,
} from "./desktop-connectivity";

const wifi = { state: "present", standard: "Wi-Fi 6", source: manualSource };
const exact = { desktopId: "atlas-g", revision: 1, wifi };
function values(connectivity: unknown) {
  return desktopConnectivityValues(
    desktopRevisionSchema.parse({ ...createAtlasRevision(), connectivity }),
  );
}

it("filtra apenas fatos técnicos confirmados para o PC e a revisão", () => {
  expect(values(exact)).toEqual(["Wi-Fi"]);
  expect(values(undefined)).toEqual([]);
  expect(values({ ...exact, desktopId: "outro" })).toEqual([]);
  expect(values({ ...exact, revision: 2 })).toEqual([]);
  expect(values({ ...exact, scope: "generic" })).toEqual([]);
  expect(values({ ...exact, wifi: { state: "present" } })).toEqual([]);
  expect(
    values({
      ...exact,
      wifi: { ...wifi, source: { kind: "seller", reference: "Anúncio" } },
    }),
  ).toEqual([]);
});

it("omite só a afirmação conflitante, inclusive por padrão e velocidade, em qualquer ordem", () => {
  const ethernet = {
    state: "present",
    speed: { value: 1000, unit: "Mbps" },
    source: manualSource,
  };
  const present = { ...exact, bluetooth: wifi, ethernet };
  const denied = { ...exact, wifi: { state: "absent", source: manualSource } };
  expect(values([present, denied])).toEqual(["Bluetooth", "Ethernet"]);
  expect(values([denied, present])).toEqual(["Bluetooth", "Ethernet"]);
  expect(
    values([
      present,
      {
        ...exact,
        wifi: { ...wifi, standard: "Wi-Fi 5" },
        ethernet: { ...ethernet, speed: { value: 100, unit: "Mbps" } },
      },
    ]),
  ).toEqual(["Bluetooth"]);
  expect(
    values([present, { ...exact, wifi: { ...wifi, standard: " wi-fi  6 " } }]),
  ).toEqual(["Wi-Fi", "Bluetooth", "Ethernet"]);
  expect(
    values({
      ...exact,
      bluetooth: { state: "unknown" },
      ethernet: { ...ethernet, speed: { value: 1, unit: "Gbps" } },
    }),
  ).toEqual(["Wi-Fi"]);
});

it("filtra tipos de portas documentadas sem deduzir vídeo funcional e sem duplicar conectores", () => {
  const front = { kind: "usb-c", location: "front", quantity: 1 };
  const back = { ...front, location: "rear" };
  const hdmi = { kind: "hdmi", quantity: 1 };
  function record(...items: unknown[]) {
    return {
      ...exact,
      ports: { state: "present", source: manualSource, items },
    };
  }
  const ports = record(front, back, hdmi);
  expect(values([ports, record(hdmi, front, back)])).toEqual([
    "Wi-Fi",
    "HDMI",
    "USB-C",
  ]);
  expect(values([ports, record(front)])).toEqual(["Wi-Fi"]);
  expect(values(record(front, front))).toEqual(["Wi-Fi"]);
  expect(values(record(front, { ...front, location: "unspecified" }))).toEqual([
    "Wi-Fi",
  ]);
  expect(values(record({ ...front, kind: "internal" }))).toEqual(["Wi-Fi"]);
});

function compare(connectivity: unknown) {
  return desktopConnectivityComparison(
    desktopRevisionSchema.parse({ ...createAtlasRevision(), connectivity }),
  );
}

it("distingue ausência comprovada de conflito e de evidência de outra revisão", () => {
  const absent = { state: "absent", source: manualSource };
  expect(
    compare([
      { ...exact, bluetooth: absent, ports: absent },
      { ...exact, wifi: absent },
      { ...exact, revision: 2, ethernet: absent },
    ]),
  ).toEqual({
    wifi: "Desconhecido",
    bluetooth: "Ausente",
    ethernet: "Desconhecido",
    ports: "Ausente",
  });
});

it("compara padrões, velocidade e portas com quantidade e localização sem inferir saída de vídeo", () => {
  const present = { state: "present", source: manualSource };
  const items = [
    { kind: "usb-c", location: "rear", quantity: 2, standard: "3.2" },
    { kind: "hdmi", quantity: 1 },
  ];
  const record = {
    ...exact,
    bluetooth: present,
    ethernet: { ...present, speed: { value: 1000, unit: "Mbps" } },
    ports: { ...present, items },
  };
  expect(
    compare([
      record,
      {
        ...record,
        wifi: present,
        ports: { ...present, items: items.toReversed() },
      },
    ]),
  ).toEqual({
    wifi: "Wi-Fi 6",
    bluetooth: "Presente",
    ethernet: "1000 Mbps",
    ports: "1× HDMI, 2× USB-C 3.2 (traseira)",
  });
  expect(
    compare([
      record,
      {
        ...exact,
        wifi: { ...wifi, standard: "Wi-Fi 5" },
        ethernet: { ...present, speed: { value: 100, unit: "Mbps" } },
        ports: { ...present, items: [{ kind: "hdmi", quantity: 2 }] },
      },
    ]),
  ).toEqual({
    wifi: "Desconhecido",
    bluetooth: "Presente",
    ethernet: "Desconhecido",
    ports: "Desconhecido",
  });
});
