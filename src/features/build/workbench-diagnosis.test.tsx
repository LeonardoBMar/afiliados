// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
import { createProductCatalog } from "@/mocks/products";
import { Findings } from "./workbench-diagnosis";

afterEach(cleanup);
const models = createProductCatalog().models.filter((model) => "role" in model);

it("explica o conflito de slots uma vez, com os dois modelos, fontes e opções de correção", () => {
  const items = models
    .filter(({ id }) => ["motherboard", "flux-d32"].includes(id))
    .map((model) => ({ model, quantity: model.id === "flux-d32" ? 3 : 1 }));
  const names = new Map(items.map(({ model }) => [model.id, model.name]));
  render(
    <Findings
      report={evaluateBuildCompatibility({ items })}
      names={names}
      modelId="flux-d32"
    />,
  );
  expect(screen.getAllByText(/precisa de 6 slots.*oferece 4/)).toHaveLength(1);
  expect(screen.getByText(/Reduza.*ou.*placa-mãe/)).toBeTruthy();
  expect(
    screen.getByText(
      /Ficha simulada de motherboard.*Ficha simulada de flux-d32/,
    ),
  ).toBeTruthy();
  expect(
    screen.getAllByText(/Flux D32 DDR5 32 GB · Placa-mãe B/).length,
  ).toBeGreaterThan(0);
  expect(screen.queryByText(/Soquete da CPU/)).toBeNull();
});
it("mostra a divergência de soquete sem concluir suporte de BIOS ou potência", () => {
  const source = { kind: "manual", reference: "Manual da CPU" };
  const items = models
    .filter(({ id }) => ["cpu", "motherboard", "powerSupply"].includes(id))
    .map((model) => ({
      model:
        model.role === "cpu"
          ? {
              ...model,
              technical: {
                ...model.technical,
                socket: { value: "AM5", source },
              },
            }
          : model,
      quantity: 1,
    }));
  render(
    <Findings
      report={evaluateBuildCompatibility({ items })}
      names={new Map()}
    />,
  );
  expect(
    screen.getByText(/CPU usa AM5.*placa-mãe usa AM4.*Troque/),
  ).toBeTruthy();
  expect(
    screen.getByText(/Manual da CPU · Ficha simulada de motherboard/),
  ).toBeTruthy();
  expect(screen.getByText(/lista de processadores.*BIOS mínima/)).toBeTruthy();
  expect(screen.getByText(/550 W.*consumo.*incompleto/)).toBeTruthy();
});
it("distingue a memória da placa-mãe e o controlador do processador", () => {
  const items = models
    .filter(({ id }) => ["motherboard", "memory", "cpu"].includes(id))
    .map((model) => ({ model, quantity: 1 }));
  render(
    <Findings
      report={evaluateBuildCompatibility({ items })}
      names={new Map()}
      modelId="memory"
    />,
  );
  expect(
    screen.getByText(/Memória da placa-mãe · Não verificado/),
  ).toBeTruthy();
  expect(
    screen.getByText(/Controlador de memória da CPU · Não verificado/),
  ).toBeTruthy();
  expect(screen.getAllByText(/8 GB.*Confira os limites/)).toHaveLength(2);
});
it("explica a ausência de verificações para um item removido do catálogo", () => {
  render(
    <Findings
      report={evaluateBuildCompatibility({ items: [] })}
      names={new Map()}
      modelId="ausente"
    />,
  );
  expect(screen.getByText(/Não há verificações disponíveis/)).toBeTruthy();
});
