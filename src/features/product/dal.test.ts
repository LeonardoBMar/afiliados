import "server-only";
import { expect, it, vi } from "vitest";
import { readProduct } from "./dal";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

it("rejeita separadores, espaços e cenários ambíguos", async () => {
  for (const id of [" gpu-4060", "gpu-4060 ", "gpu/4060", "gpu\\4060", " "])
    expect(await readProduct(id, "falha")).toEqual({ status: "invalid-input" });
  for (const scenario of ["outro", ["falha", "falha"]])
    expect(await readProduct("gpu-4060", scenario)).toEqual({
      status: "invalid-input",
    });
});

it("isola as simulações e recupera a leitura normal", async () => {
  for (const scenario of ["sem-estoque", "vencida"])
    expect(await readProduct("gpu-4060", scenario)).toMatchObject({
      status: "no-price",
      offers: [],
    });
  expect(await readProduct("gpu-4060", "sem-imagem")).toMatchObject({
    images: [],
  });
  expect(await readProduct("gpu-4060", "falha")).toEqual({
    status: "unavailable",
  });
  expect(await readProduct("gpu-4060", undefined)).toMatchObject({
    status: "available",
  });
});
