import { expect, it } from "vitest";
import { checkPhysicalFit } from "./physical-fit";

const source = { kind: "manual", reference: "Gabinete A, p. 5" };
const sheet = { kind: "manufacturer", reference: "Ficha do modelo" };
const limits = {
  source,
  boardFormats: ["ATX", "Micro-ATX"],
  boardWidthMm: 244,
  supplyFormats: ["ATX", "SFX"],
  supplyLengthMm: 180,
  bayIntrusionMm: 20,
  gpuLengthMm: 320,
  gpuHeightMm: 145,
  gpuThicknessMm: 50,
  gpuSlots: 3,
  connectorClearanceMm: 30,
  coolerHeightMm: 160,
};
const enclosure = {
  role: "case",
  id: "box",
  technical: { boardFormat: { value: "ATX", source }, fit: limits },
};
const board = {
  role: "motherboard",
  id: "board",
  technical: { fit: { source: sheet, format: "ATX", widthMm: 244 } },
};
const supply = {
  role: "powerSupply",
  id: "psu",
  technical: { fit: { source: sheet, format: "SFX", lengthMm: 160 } },
};
const dimensions = {
  source: sheet,
  lengthMm: 320,
  heightMm: 145,
  thicknessMm: 50,
  slots: 3,
  connectorClearanceMm: 30,
};
const gpu = { role: "graphics", id: "gpu", technical: { fit: dimensions } };

it("confirma os limites exatos, desconta a baia e preserva modelos e fontes em qualquer ordem", () => {
  const parts = [enclosure, board, supply, gpu];
  const result = checkPhysicalFit({ parts });
  expect(checkPhysicalFit({ parts: [...parts].reverse() })).toEqual(result);
  expect(result.checks).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        requirement: "board-format",
        status: "satisfied",
      }),
      expect.objectContaining({
        requirement: "supply-format",
        status: "satisfied",
      }),
      expect.objectContaining({
        requirement: "supply-length",
        status: "satisfied",
        limit: 160,
      }),
      expect.objectContaining({
        requirement: "gpu-length",
        status: "satisfied",
        modelIds: ["gpu", "box"],
        value: 320,
        limit: 320,
        sources: [sheet, source],
      }),
    ]),
  );
});
it.each([
  ["heightMm", 146, "gpu-height"],
  ["lengthMm", 321, "gpu-length"],
  ["thicknessMm", 51, "gpu-thickness"],
  ["slots", 4, "gpu-slots"],
  ["connectorClearanceMm", 31, "gpu-connector"],
] as const)(
  "rejeita excesso de %s mesmo com outra medida desconhecida",
  (key, value, requirement) => {
    const fit = { ...dimensions, heightMm: undefined, [key]: value };
    const result = checkPhysicalFit({
      parts: [enclosure, { ...gpu, technical: { fit } }],
    });
    expect(result.checks).toContainEqual(
      expect.objectContaining({
        requirement,
        status: "conflict",
        action: "review-selection",
      }),
    );
  },
);
it("não presume que o formato único do cadastro antigo seja uma lista exaustiva", () => {
  const box = {
    ...enclosure,
    technical: { boardFormat: enclosure.technical.boardFormat },
  };
  const small = {
    ...board,
    technical: { fit: { source: sheet, format: "Micro-ATX" } },
  };
  const { checks } = checkPhysicalFit({ parts: [box, small, gpu] });
  expect(checks.find((c) => c.requirement === "board-format")?.status).toBe(
    "unverified",
  );
  expect(checks.find((c) => c.requirement === "gpu-length")?.status).toBe(
    "unverified",
  );
  expect(checks.find((c) => c.requirement === "supply-length")?.status).toBe(
    "pending",
  );
});
const cpu = {
  role: "cpu",
  id: "cpu",
  technical: {
    socket: { value: "AM5", source: sheet },
    cooler: { state: "present", source: sheet },
  },
};
const mainboard = {
  ...board,
  technical: {
    fit: {
      ...board.technical.fit,
      mount: "AM5",
      coolerClearanceMm: 48,
      headers: ["PWM", "PUMP"],
    },
  },
};
const ram = {
  id: "ram",
  role: "memory",
  technical: { height: { value: 42, unit: "mm", source: sheet } },
};
const coolerFit = {
  source: sheet,
  sockets: ["AM5"],
  mounts: ["AM5"],
  heightMm: 160,
  overhangMm: 48,
  ramClearanceMm: 42,
  fanHeader: "PWM",
  lightingHeader: "ARGB",
};
const air = {
  role: "cooling",
  subcategory: "air-cooler",
  id: "air",
  technical: { fit: coolerFit },
};
const build = [cpu, mainboard, ram, enclosure];
it("distingue encaixe, iluminação opcional e falta de prova térmica", () => {
  const { checks } = checkPhysicalFit({ parts: [...build, air] });
  for (const requirement of [
    "cooler-socket",
    "cooler-mount",
    "cooler-height",
    "ram-clearance",
    "board-clearance",
    "fan-header",
  ]) {
    expect(checks.find((c) => c.requirement === requirement)?.status).toBe(
      "satisfied",
    );
  }
  expect(checks.find((c) => c.requirement === "lighting-header")).toMatchObject(
    { status: "attention", reason: "optional-feature-unavailable" },
  );
  expect(checks.find((c) => c.requirement === "thermal-support")?.status).toBe(
    "unverified",
  );
});
it("usa evidência térmica só para a CPU exata e mantém conflitos físicos independentes", () => {
  const fit = {
    ...coolerFit,
    ramClearanceMm: 41,
    mounts: ["LGA1700"],
    thermal: [{ cpuId: "cpu", adequate: true, source }],
  };
  const { checks } = checkPhysicalFit({
    parts: [...build, { ...air, technical: { fit } }],
  });
  expect(checks.find((c) => c.requirement === "thermal-support")).toMatchObject(
    { status: "satisfied", sources: [source] },
  );
  expect(
    checks
      .filter((c) => c.status === "conflict")
      .map((c) => c.requirement)
      .sort(),
  ).toEqual(["cooler-mount", "ram-clearance"]);
});
it("preserva o cooler incluído sem deduzir capacidade térmica", () => {
  const result = checkPhysicalFit({ parts: build });
  expect(result.includedCooler).toEqual(cpu.technical.cooler);
  expect(
    result.checks.find((c) => c.requirement === "thermal-support")?.status,
  ).toBe("unverified");
});
const front = {
  position: "front",
  lengthMm: 280,
  widthMm: 140,
  depthMm: 55,
  gpuFreeDepthMm: 15,
};
const top = { ...front, position: "top", gpuFreeDepthMm: null };
const liquid = {
  ...air,
  id: "aio",
  subcategory: "liquid-cooler",
  technical: {
    fit: {
      ...coolerFit,
      pumpHeader: "PUMP",
      radiatorLengthMm: 280,
      radiatorWidthMm: 140,
      radiatorThicknessMm: 30,
      fanThicknessMm: 25,
    },
  },
};
const tower = {
  ...enclosure,
  technical: {
    ...enclosure.technical,
    fit: { ...limits, positions: [front, top] },
  },
};
const waterParts = [cpu, mainboard, ram, gpu, liquid];
it("desconta radiador e ventoinhas apenas no caminho da GPU e sugere posição comprovada", () => {
  const result = checkPhysicalFit({
    parts: [...waterParts, tower],
    position: "front",
  });
  expect(
    result.checks.find((c) => c.requirement === "gpu-length"),
  ).toMatchObject({
    status: "conflict",
    limit: 280,
    modelIds: ["gpu", "box", "aio"],
  });
  expect(result.alternative).toBe("top");
  const moved = checkPhysicalFit({
    parts: [tower, ...waterParts],
    position: "top",
  });
  expect(
    moved.checks.find((c) => c.requirement === "gpu-length"),
  ).toMatchObject({ status: "satisfied", limit: 320 });
  expect(
    moved.checks.find((c) => c.requirement === "radiator-depth"),
  ).toMatchObject({ status: "satisfied", value: 55 });
  expect(moved.alternative).toBeUndefined();
});
it.each([54, undefined])(
  "não sugere posição com profundidade insuficiente ou desconhecida (%s)",
  (depthMm) => {
    const box = {
      ...tower,
      technical: {
        fit: { ...limits, positions: [front, { ...top, depthMm }] },
      },
    };
    expect(
      checkPhysicalFit({ parts: [...waterParts, box], position: "front" })
        .alternative,
    ).toBeUndefined();
  },
);
it("não recomenda mudar a posição se falta a conexão da bomba", () => {
  const boardWithoutPump = {
    ...board,
    technical: { fit: { ...mainboard.technical.fit, headers: ["PWM"] } },
  };
  const result = checkPhysicalFit({
    parts: [cpu, boardWithoutPump, ram, gpu, liquid, tower],
    position: "front",
  });
  expect(result.alternative).toBeUndefined();
  expect(
    result.checks.find((c) => c.requirement === "pump-header")?.status,
  ).toBe("conflict");
});
it("desconta ventoinhas do gabinete uma vez, mesmo sem radiador", () => {
  const box = {
    ...enclosure,
    technical: { fit: { ...limits, fanIntrusionMm: 15 } },
  };
  expect(
    checkPhysicalFit({ parts: [gpu, box] }).checks.find(
      (check) => check.requirement === "gpu-length",
    ),
  ).toMatchObject({ status: "conflict", limit: 305 });
});
it("não apaga excesso de comprimento comprovado quando a espessura é desconhecida", () => {
  const aio = {
    ...liquid,
    technical: { fit: { ...liquid.technical.fit, fanThicknessMm: undefined } },
  };
  const long = { ...gpu, technical: { fit: { ...dimensions, lengthMm: 330 } } };
  const { checks } = checkPhysicalFit({
    parts: [aio, long, tower],
    position: "front",
  });
  expect(checks.find((c) => c.requirement === "gpu-length")?.status).toBe(
    "conflict",
  );
  expect(checks.find((c) => c.requirement === "radiator-depth")?.status).toBe(
    "unverified",
  );
});
it("distingue formatos incompatíveis, excesso da fonte e suporte térmico de outra CPU", () => {
  const box = {
    ...enclosure,
    technical: {
      fit: {
        ...limits,
        boardFormats: ["Mini-ITX"],
        supplyFormats: ["ATX"],
        bayIntrusionMm: 21,
      },
    },
  };
  const cooler = {
    ...air,
    technical: {
      fit: {
        ...coolerFit,
        thermal: [{ cpuId: "other", adequate: true, source }],
      },
    },
  };
  const { checks } = checkPhysicalFit({
    parts: [cpu, mainboard, ram, box, cooler, supply],
  });
  expect(
    checks.filter((c) => c.status === "conflict").map((c) => c.requirement),
  ).toEqual(["board-format", "supply-format", "supply-length"]);
  expect(checks.find((c) => c.requirement === "thermal-support")?.status).toBe(
    "unverified",
  );
});
it("rejeita modelos duplicados e medidas sem origem", () => {
  expect(() => checkPhysicalFit({ parts: [gpu, gpu] })).toThrow();
  expect(() =>
    checkPhysicalFit({
      parts: [{ ...gpu, technical: { fit: { lengthMm: 320 } } }],
    }),
  ).toThrow();
});
it("rejeita posições ambíguas e não sugere reposicionar o radiador em gabinete incompatível com a placa", () => {
  const duplicate = { ...front, position: "FRONT" };
  const fit = { ...limits, positions: [front, duplicate] };
  expect(() =>
    checkPhysicalFit({ parts: [{ ...tower, technical: { fit } }] }),
  ).toThrow();
  const box = {
    ...tower,
    technical: { fit: { ...tower.technical.fit, boardFormats: ["Mini-ITX"] } },
  };
  expect(
    checkPhysicalFit({ parts: [...waterParts, box], position: "front" })
      .alternative,
  ).toBeUndefined();
});
it("não reserva o único conector PWM para a ventoinha e a bomba juntas", () => {
  const aio = {
    ...liquid,
    technical: { fit: { ...liquid.technical.fit, pumpHeader: "pwm" } },
  };
  const result = checkPhysicalFit({
    parts: [cpu, mainboard, ram, tower, gpu, aio],
    position: "front",
  });
  expect(
    result.checks.find((c) => c.requirement === "pump-header")?.status,
  ).toBe("conflict");
  expect(result.alternative).toBeUndefined();
});
