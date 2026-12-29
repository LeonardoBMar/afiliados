import { guidedDemoScenarioSchema } from "../src/features/guided-setup/schemas";
import { radarScenarioSchema } from "../src/features/radar/preview-scenarios";
import { showcaseScenarioSchema } from "../src/features/showcase/preview-scenarios";

const sharedTerms = new Set([
  "over-budget",
  "unavailable",
  "empty",
  "available",
  "timeout",
]);

function scenarioTokens(scenario: string) {
  return [
    JSON.stringify(scenario),
    `'${scenario}'`,
    ...(scenario.includes("-") ? [scenario] : []),
  ];
}

const forbiddenTokens = new Set([
  "RadarDemoLink",
  "Manual simulado de ",
  "Ficha simulada de ",
  "oferta-video-b",
  "echo-h7",
  "vector-m2-wired",
  "axis-k75-tkl",
  "horizon-27q",
  "horizon-24f",
  "arc-pad",
  "arc-hub",
  "Arc Pad",
  "Arc Hub USB",
  "Placa de vídeo B · 6 GB",
  "Parceiro Orbital",
  "Loja simulada ",
  "design-system/radar",
  ...radarScenarioSchema.options.flatMap(scenarioTokens),
  "guiadoCenario",
  "kurotech:guided:",
  "kurotech:pending-guided-metrics:",
  "/api/modo-guiado/",
  "/modo-guiado/saida",
  "Métricas da demonstração",
  ...[...showcaseScenarioSchema.options, ...guidedDemoScenarioSchema.options]
    .filter((scenario) => !sharedTerms.has(scenario))
    .flatMap(scenarioTokens),
]);

const demoPatterns = [
  /(?:loja-[a-d]|referencia|medicao)\.example|(?:orbital|pulso|sample-\d+)\.example\.invalid/,
  /(?:Torre|Loja) [A-D] \(simulação\)/u,
  /R\$(?:\s|&nbsp;)*4\.(?:420|530|620|920),00/,
  /(?:total|minimum)Cents["']?\s*:\s*(?:442000|453000|462000|492000)\b/,
  /pixCents["']?\s*:\s*(?:169990|24990|39990|57990|32990|179990|72000)\b/,
  /commercialResults["']?\s*:\s*\d+/,
];

export function findDemoMarker(content: string) {
  for (const token of forbiddenTokens)
    if (content.includes(token)) return token;
  for (const pattern of demoPatterns) {
    const match = content.match(pattern);
    if (match) return match[0];
  }
}
