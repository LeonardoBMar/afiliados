// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FullFooter } from "../footer/footer";
import { BuildAccessContext } from "../navigation/build-access";
import { MountingModes } from "./mounting-modes";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("next/server", () => ({ connection: async () => {} }));
afterEach(cleanup);

it("preserva os atalhos da Home e a transparência comercial no rodapé de demonstração", () => {
  const html = renderToStaticMarkup(<FullFooter heading="h4" />);
  const footer = new DOMParser().parseFromString(html, "text/html");
  expect(
    Array.from(footer.querySelectorAll("h4"), (h) => h.textContent),
  ).toEqual([
    "Plataforma",
    "Transparência",
    "Institucional",
    "Transparência comercial",
  ]);
  expect(
    Array.from(footer.querySelectorAll("li a"), (a) => a.getAttribute("href")),
  ).toEqual([
    "/",
    "#radar-titulo",
    "#vitrine-titulo",
    "/como-funciona#como-escolhemos",
    "/como-funciona#precos",
    "/transparencia#afiliados",
    "/transparencia#lojas-monitoradas",
    "/sobre",
    "/privacidade",
    "/termos",
  ]);
  expect(footer.body.textContent).toContain(
    "A comissão não influencia a ordem das ofertas",
  );
});

it("só ativa os modos disponíveis e prioriza destinos de demonstração", () => {
  const { rerender } = render(<MountingModes />);
  expect(screen.queryByRole("link")).toBeNull();
  rerender(<MountingModes guidedAvailable />);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/modo-guiado");
  rerender(<MountingModes guidedAvailable benchAvailable />);
  expect(
    screen
      .getByRole("link", { name: /Modo Bancada.*Abrir bancada/ })
      .getAttribute("href"),
  ).toBe("/bancada");
  rerender(
    <BuildAccessContext value={{ count: 1, dialogId: "panel", open: vi.fn() }}>
      <MountingModes guidedAvailable benchAvailable />
    </BuildAccessContext>,
  );
  expect(
    screen
      .getByRole("link", { name: /Modo Bancada.*Continuar montagem/ })
      .getAttribute("href"),
  ).toBe("/bancada");
  rerender(
    <MountingModes
      guidedAvailable
      demonstration={{ guided: "#guia", bench: "#bancada" }}
    />,
  );
  expect(
    screen.getAllByRole("link").map((a) => a.getAttribute("href")),
  ).toEqual(["#guia", "#bancada"]);
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
    "Como você quer montar seu PC?",
  );
});
