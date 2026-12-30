import { expect, it } from "vitest";
import { findDemoMarker } from "./demo-markers";

it.each([
  "full-radar",
  "https://sample-4.example.invalid/video-b",
  "Loja simulada 3",
  "Manual simulado de cpu-b",
  "Ficha simulada de storage",
  "oferta-video-b",
  '{"modelId":"echo-h7-wired"}',
  "Arc Pad",
  "Arc Hub USB",
  "Placa de vídeo B · 6 GB",
  '{"pixCents":72000}',
  "Parceiro Orbital",
  "comparacao-ofertas",
  "offer-expires-on-exit",
  "single-build",
  "price-increases-on-exit",
  "guiadoCenario",
  "https://loja-a.example/cpu",
  "Torre A (simulação)",
  "R$\u00a04.420,00",
  '{"totalCents":442000}',
  "/api/modo-guiado/metricas",
  '{"commercialResults":3,"exitRate":0.5}',
  '{"pixCents":169990}',
  "R$ 4.920,00",
  "R$ 4.530,00",
  '{"totalCents":453000}',
  "https://referencia.example/torre-a/cs2/fluidez",
  "https://medicao.example/torre-a/cs2/fluidez",
  "Métricas da demonstração",
])("detecta a simulação pública em %s", (sample) => {
  expect(findDemoMarker(sample)).toBeDefined();
});

it("aceita estados públicos, números isolados e timeouts do framework", () => {
  expect(
    findDemoMarker(
      '["vitrineCenario","available","over-budget","empty","unavailable","timeout",442000]',
    ),
  ).toBeUndefined();
});
