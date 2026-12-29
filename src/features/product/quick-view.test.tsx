// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { createProductDetailQuery } from "@/features/catalog/product-detail";
import { catalogClock } from "@/mocks/catalog-clock";
import { createProductCatalog } from "@/mocks/products";
import { readProduct } from "./dal";
import { ProductQuickView } from "./quick-view";

vi.mock("./dal", () => ({ readProduct: vi.fn() }));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));
afterEach(cleanup);

Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.open = true;
    this.querySelector("button")?.focus();
  },
  close(this: HTMLDialogElement) {
    this.open = false;
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  },
});

it("abre a ficha e ofertas do modelo com diagnóstico, sem liberar a compra avulsa", async () => {
  const user = userEvent.setup();
  const modelId = "gpu-4060";
  const query = createProductDetailQuery({
    clock: catalogClock,
    load: async () => ({ ...createProductCatalog(), modelId, images: [] }),
  });
  vi.mocked(readProduct).mockImplementation((id) => query({ modelId: id }));
  const close = vi.fn();
  render(
    <StrictMode>
      <ProductQuickView modelId="gpu-4060" onClose={close}>
        <p>Verificação pendente</p>
      </ProductQuickView>
    </StrictMode>,
  );
  screen.getByRole("dialog", { name: "Visão rápida" });
  const button = screen.getByRole("button", { name: "Fechar visão rápida" });
  expect(document.activeElement).toBe(button);
  await screen.findByRole("heading", { name: "GeForce RTX 4060" });
  screen.getByText("Verificação pendente");
  screen.getByRole("region", { name: "Galeria" });
  screen.getByRole("region", { name: "Ficha técnica" });
  screen.getByText("8 GB");
  screen.getByRole("region", { name: "Ofertas" });
  screen.getByText(/1\.849,00/);
  expect(screen.queryByRole("button", { name: /Simular compra/ })).toBeNull();
  const link = screen.getByRole("link", { name: "Ver detalhes completos" });
  expect(link.getAttribute("href")).toBe("/produto/gpu-4060");
  await user.tab({ shift: true });
  expect(document.activeElement).toBe(link);
  await user.tab();
  expect(document.activeElement).toBe(button);
  await user.click(button);
  expect(close).toHaveBeenCalledTimes(1);
});

it("permite consultar de novo após falha sem deixar o foco no fundo", async () => {
  const user = userEvent.setup();
  vi.mocked(readProduct)
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce({ status: "not-found" });
  render(<ProductQuickView modelId="atlas-g" onClose={vi.fn()} />);
  expect(screen.getByRole("status").textContent).toBe("Carregando produto…");
  await user.click(
    await screen.findByRole("button", { name: "Tentar novamente" }),
  );
  expect(await screen.findByText("Produto indisponível.")).toBeTruthy();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Fechar visão rápida" }),
  );
  expect(screen.queryByRole("link")).toBeNull();
});
