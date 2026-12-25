import { expect, it } from "vitest";
import { checkPhysicalFit } from "./physical-fit";

const source = { kind: "manual", reference: "Manual do gabinete" };
const fit = {
  source,
  supplyLengthMm: 180,
  gpuLengthMm: 320,
  positions: [{ position: "front", depthMm: 55, gpuFreeDepthMm: 0 }],
};
const box = { role: "case", id: "case", technical: { fit } };
it.each([
  [190, "conflict"],
  [180, "unverified"],
] as const)(
  "preserva o limite máximo de fonte mesmo sem a ocupação das baias (%i mm)",
  (lengthMm, status) => {
    const psu = {
      role: "powerSupply",
      id: "supply",
      technical: { fit: { source, lengthMm } },
    };
    expect(
      checkPhysicalFit({ parts: [box, psu] }).checks.find(
        (c) => c.requirement === "supply-length",
      )?.status,
    ).toBe(status);
  },
);
it("preserva a espessura mínima comprovada diante de uma ventoinha sem medida", () => {
  const aio = {
    role: "cooling",
    subcategory: "liquid-cooler",
    id: "aio",
    technical: { fit: { source, radiatorThicknessMm: 60 } },
  };
  const gpu = {
    role: "graphics",
    id: "gpu",
    technical: { fit: { source, lengthMm: 300 } },
  };
  const result = checkPhysicalFit({
    parts: [box, aio, gpu],
    position: "front",
  });
  for (const key of ["radiator-depth", "gpu-length"])
    expect(result.checks.find((c) => c.requirement === key)?.status).toBe(
      "conflict",
    );
});
it("registra ausência de GPU dedicada sem decidir a completude do vídeo", () => {
  expect(checkPhysicalFit({ parts: [box] }).dedicatedGraphicsSelected).toBe(
    false,
  );
});
const fan = {
  role: "cooling",
  subcategory: "fan",
  id: "fan",
  technical: {
    fanDiameter: { value: 120, unit: "mm", source },
    fit: { source, fanThicknessMm: 25, fanHeader: "PWM" },
  },
};
const fanPosition = {
  position: "front-1",
  diametersMm: [120],
  depthMm: 25,
  gpuFreeDepthMm: 0,
  blockedRadiators: ["front"],
};
const tower = {
  ...box,
  technical: {
    fit: { ...fit, fanPositions: [fanPosition], controllerHeaders: ["PWM"] },
  },
};
const extra = {
  model: fan,
  position: "front-1",
  origin: "additional",
  connection: "controller",
};
it("desconta a ventoinha adicional, confere posição e reserva o controlador", () => {
  const gpu = {
    role: "graphics",
    id: "gpu",
    technical: { fit: { source, lengthMm: 310 } },
  };
  const { checks } = checkPhysicalFit({ parts: [tower, gpu], fans: [extra] });
  expect(checks.find((c) => c.requirement === "gpu-length")).toMatchObject({
    status: "conflict",
    limit: 295,
    modelIds: ["gpu", "case", "fan"],
  });
  for (const key of [
    "fan-position",
    "fan-diameter",
    "fan-depth",
    "case-fan-header",
  ])
    expect(checks.find((c) => c.requirement === key)?.status).toBe("satisfied");
});
it("não desconta novamente a ventoinha incluída na folga de referência", () => {
  const gpu = {
    role: "graphics",
    id: "gpu",
    technical: { fit: { source, lengthMm: 310 } },
  };
  const { checks } = checkPhysicalFit({
    parts: [tower, gpu],
    fans: [{ ...extra, origin: "included" }],
  });
  expect(checks.find((c) => c.requirement === "gpu-length")).toMatchObject({
    status: "satisfied",
    limit: 320,
  });
});
it("impede duas unidades na mesma posição e identifica interferência com radiador", () => {
  expect(() =>
    checkPhysicalFit({ parts: [tower], fans: [extra, extra] }),
  ).toThrow();
  const aio = { id: "aio", role: "cooling", subcategory: "liquid-cooler" };
  const { checks } = checkPhysicalFit({
    parts: [tower, aio],
    fans: [extra],
    position: "front",
  });
  expect(checks.find((c) => c.requirement === "fan-radiator")?.status).toBe(
    "conflict",
  );
});
it("prioriza ventilação sobre iluminação quando ambas pedem a última porta", () => {
  const board = {
    role: "motherboard",
    id: "board",
    technical: { fit: { source, headers: ["FAN", "PWM"] } },
  };
  const cooler = {
    id: "air",
    role: "cooling",
    subcategory: "air-cooler",
    technical: { fit: { source, fanHeader: "FAN", lightingHeader: "PWM" } },
  };
  const { checks } = checkPhysicalFit({
    parts: [tower, board, cooler],
    fans: [{ ...extra, connection: "board" }],
  });
  expect(checks.find((c) => c.requirement === "case-fan-header")?.status).toBe(
    "satisfied",
  );
  expect(checks.find((c) => c.requirement === "lighting-header")).toMatchObject(
    { status: "attention", limit: [] },
  );
});
it("não atribui uma posição inexistente a bloqueios das ventoinhas", () => {
  const slots = ["A", "B"].map((position) => ({
    ...fanPosition,
    position,
    blockedRadiators: [],
  }));
  const enclosure = {
    ...box,
    technical: {
      fit: { ...fit, fanPositions: slots, controllerHeaders: ["PWM", "PWM"] },
    },
  };
  const cooler = { id: "aio", role: "cooling", subcategory: "liquid-cooler" };
  const fans = slots.map(({ position }) => ({ ...extra, position }));
  const { checks } = checkPhysicalFit({
    parts: [enclosure, cooler],
    fans,
    position: "top",
  });
  expect(
    checks.filter((c) => c.status === "conflict").map((c) => c.requirement),
  ).toEqual(["radiator-position"]);
});
