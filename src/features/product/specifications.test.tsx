// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { productDisplaySchema } from "@/features/catalog/products";
import { dataSheet } from "@/mocks/catalog-specifications";
import { createProductCatalog } from "@/mocks/products";
import { createStorageVariantCatalog } from "@/mocks/storage-variants";
import { ProductSpecifications } from "./specifications";

afterEach(cleanup);
const catalog = createProductCatalog();
function model(id: string) {
  return productDisplaySchema.parse(
    catalog.models.find((item) => item.id === id),
  );
}

test("distingue SSDs de mesmo nome e reinicia as fontes na troca", () => {
  const drives = createStorageVariantCatalog().models;
  function drive(id: string) {
    return productDisplaySchema.parse(drives.find((item) => item.id === id));
  }
  const view = render(<ProductSpecifications model={drive("storage")} />);
  screen.getByText("SSD Nova");
  screen.getByText("1 TB");
  screen.getByText("Consultar fontes").click();
  expect(screen.getByText("Consultar fontes").closest("details")?.open).toBe(
    true,
  );
  view.rerender(<ProductSpecifications model={drive("storage-2")} />);
  screen.getByText("SSD Nova");
  screen.getByText("2 TB");
  expect(screen.queryByText("1 TB")).toBeNull();
  expect(screen.getByText("Consultar fontes").closest("details")?.open).toBe(
    false,
  );
});

test("diferencia um kit de dois módulos de uma unidade com a mesma capacidade total", () => {
  const kit = model("flux-d32");
  const view = render(<ProductSpecifications model={kit} />);
  screen.getByText("1 kit");
  screen.getByText("2 × 16 GB");
  screen.getByText("32 GB");
  const source = dataSheet("single");
  const single = productDisplaySchema.parse({
    ...model("flux-d16"),
    name: "Módulo de 32 GB",
    technical: { moduleCapacity: { value: 32, unit: "GB", source } },
  });
  view.rerender(<ProductSpecifications model={single} />);
  screen.getByText("1 unidade");
  screen.getByText("1 × 32 GB");
  screen.getByText("32 GB");
  expect(screen.queryByText(/flux-d32/)).toBeNull();
});

test("exibe identidade e evidências sem deduzir valores do título", () => {
  const gpu = productDisplaySchema.parse({
    ...model("gpu-4060"),
    hardwareRevision: "B1",
    color: "Azul",
  });
  const view = render(<ProductSpecifications model={gpu} />);
  for (const text of ["ASUS", "GPU", "B1", "Azul", "NVIDIA", "8 GB"])
    screen.getByText(text);
  const unknown = productDisplaySchema.parse({
    ...model("gpu-4060-ti"),
    name: "Placa 24 GB",
    brand: undefined,
  });
  view.rerender(<ProductSpecifications model={unknown} />);
  expect(screen.queryByText("24 GB")).toBeNull();
  expect(screen.getAllByText("Não informado").length).toBeGreaterThanOrEqual(3);
  expect(screen.queryByText("Consultar fontes")).toBeNull();
  expect(screen.queryByText("B1")).toBeNull();
});

test.each([
  ["absent", "Ausente"],
  ["not-applicable", "Não se aplica"],
  ["unknown", "Não informado"],
])("diferencia o estado %s do cooler com sua referência", (state, label) => {
  const cpu = productDisplaySchema.parse({
    ...model("cpu-5600"),
    technical: {
      cooler: { state, source: { kind: "manual", reference: "Guia da CPU" } },
    },
  });
  render(<ProductSpecifications model={cpu} />);
  screen.getByText(label);
  screen.getByText("Manual · Guia da CPU");
});

test("mostra só as especificações da categoria e agrupa a mesma fonte", () => {
  const source = dataSheet("axis");
  const keyboard = productDisplaySchema.parse({
    ...model("axis-k75"),
    technical: {
      layout: { value: "ABNT2", source },
      switchType: { value: "Linear", source },
      resolution: { value: "4K", source },
    },
  });
  render(<ProductSpecifications model={keyboard} />);
  screen.getByText("ABNT2");
  screen.getByText("Linear");
  screen.getByText("Fabricante · Ficha simulada de axis");
  expect(screen.queryByText("4K")).toBeNull();
});

test("mantém a quantidade de módulos mesmo sem conhecer a capacidade", () => {
  const kit = productDisplaySchema.parse({
    ...model("flux-d32"),
    name: "Kit",
    technical: undefined,
    specifications: undefined,
  });
  render(<ProductSpecifications model={kit} />);
  screen.getByText("2");
  expect(screen.queryByText(/GB/)).toBeNull();
});

test("atribui a composição do kit às fontes da contagem e da capacidade", () => {
  const kit = productDisplaySchema.parse({
    ...model("flux-d32"),
    kitSource: { kind: "manual", reference: "Embalagem" },
  });
  render(<ProductSpecifications model={kit} />);
  expect(screen.getByText("Manual · Embalagem").textContent).toContain(
    "Módulos, Capacidade total",
  );
  expect(
    screen.getByText("Fabricante · Ficha simulada de flux-d32").textContent,
  ).toContain("Módulos, Capacidade total");
});

test("apresenta lacunas de composição variável no lugar da ficha genérica", () => {
  render(
    <ProductSpecifications
      model={model("atlas-g")}
      desktop={{
        revision: 2,
        composition: "Composição variável",
        components: [
          {
            id: "gap-storage",
            label: "Armazenamento",
            value: "SSD conforme estoque",
          },
        ],
        expansion: "Expansão não confirmada",
        performance: "Sem avaliação",
      }}
    />,
  );
  screen.getByRole("region", { name: "Composição do PC" });
  screen.getByText("Composição variável");
  screen.getByText("SSD conforme estoque");
  expect(screen.queryByText("Não informado")).toBeNull();
});
