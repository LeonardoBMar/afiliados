import { describe, expect, it } from "vitest";
import {
  ALLOWED_FEATURE_DEPENDENCIES,
  TEMPORARY_EXCEPTIONS,
  analyzeArchitecture,
  checkProjectArchitecture,
  extractDependencies,
  resolveModule,
} from "./check-architecture.mjs";

describe("extração AST de dependências (tipos vs. execução)", () => {
  it("diferencia imports de tipo, execução, reexportações, import dinâmico (com asserções) e require", () => {
    const code = `
      import type { A } from "@/features/catalog/schemas";
      import { type B, type C } from "../catalog/schemas";
      import { runtimeValue, type Mixed } from "./helper";
      export type { D } from "@/features/catalog/schemas";
      export { type E } from "../catalog/schemas";
      export { liveExport } from "./other";
      export * from "./star";
      export type * from "./type-star";
      type Lazy = import("@/features/catalog/schemas").Profile;
      async function load() {
        await import("@/mocks/catalog");
        await import(\`../../mocks/radar\`);
        await import("@/mocks/catalog" as const);
        await import(("@/mocks/catalog" satisfies string));
        return require("../server/secret" as const);
      }
    `;
    const deps = extractDependencies("src/features/demo/sample.ts", code);
    expect(
      deps.map(({ specifier, syntax, mode }) => [specifier, syntax, mode]),
    ).toEqual([
      ["@/features/catalog/schemas", "import", "type"],
      ["../catalog/schemas", "import", "type"],
      ["./helper", "import", "runtime"],
      ["@/features/catalog/schemas", "reexport", "type"],
      ["../catalog/schemas", "reexport", "type"],
      ["./other", "reexport", "runtime"],
      ["./star", "reexport", "runtime"],
      ["./type-star", "reexport", "type"],
      ["@/features/catalog/schemas", "import-type", "type"],
      ["@/mocks/catalog", "dynamic-import", "runtime"],
      ["../../mocks/radar", "dynamic-import", "runtime"],
      ["@/mocks/catalog", "dynamic-import", "runtime"],
      ["@/mocks/catalog", "dynamic-import", "runtime"],
      ["../server/secret", "require", "runtime"],
    ]);
  });
});

describe("limites arquiteturais — casos positivos", () => {
  it("aprova o repositório atual sem violações nem exceções obsoletas", () => {
    expect(checkProjectArchitecture().violations).toEqual([]);
  });

  it("permite importação apenas de tipos em src/components/games/ vindos do catálogo", () => {
    const files = new Map([
      ["src/features/catalog/schemas.ts", "export type Game = 'cs2';"],
      [
        "src/components/games/game-scenery.tsx",
        `
        import type { Game } from "@/features/catalog/schemas";
        import { type Game as RelGame } from "../../features/catalog/schemas";
        export type SharedGame = Game | RelGame;
        `,
      ],
    ]);
    expect(analyzeArchitecture(files, { exceptions: [] }).violations).toEqual(
      [],
    );
  });

  it("permite tipos e schemas/cenários puros de features em src/server/ e src/mocks/", () => {
    const files = new Map([
      [
        "src/features/radar/schemas.ts",
        "export const radarCatalogSchema = {}; export type RadarCatalog = {};",
      ],
      [
        "src/features/radar/preview-scenarios.ts",
        "export const radarScenarioSchema = {};",
      ],
      [
        "src/features/showcase/schemas.ts",
        "export type Filter = string; export const showcaseSchema = {};",
      ],
      [
        "src/mocks/radar.ts",
        'import { radarCatalogSchema } from "../features/radar/schemas"; export const x = radarCatalogSchema;',
      ],
      [
        "src/server/catalog/source.ts",
        `
        import type { Filter } from "@/features/showcase/schemas";
        import { radarScenarioSchema } from "@/features/radar/preview-scenarios";
        export const s: Filter = String(radarScenarioSchema);
        `,
      ],
    ]);
    expect(analyzeArchitecture(files, { exceptions: [] }).violations).toEqual(
      [],
    );
  });

  it("permite que o schema use auxiliares puros da própria feature", () => {
    const files = new Map([
      ["src/features/radar/limits.ts", "export const maxOffers = 4;"],
      [
        "src/features/radar/schemas.ts",
        'export { maxOffers } from "./limits";',
      ],
      ["src/server/source.ts", 'export * from "@/features/radar/schemas";'],
    ]);
    expect(analyzeArchitecture(files).violations).toEqual([]);
  });

  it("permite dependências autorizadas entre features (alias e relativo)", () => {
    const files = new Map([
      ["src/features/catalog/schemas.ts", "export const x = 1;"],
      [
        "src/features/recommendations/queries.ts",
        'export { x } from "../catalog/schemas";',
      ],
      [
        "src/features/guided-setup/use-case.ts",
        'import { x } from "@/features/recommendations/queries"; export const y = x;',
      ],
    ]);
    expect(analyzeArchitecture(files, { exceptions: [] }).violations).toEqual(
      [],
    );
  });

  it("permite que search dependa apenas de catalog e bloqueia outras features", () => {
    expect([...ALLOWED_FEATURE_DEPENDENCIES.search]).toEqual(["catalog"]);

    const allowedFiles = new Map([
      ["src/features/catalog/schemas.ts", "export const modelSchema = {};"],
      [
        "src/features/search/schemas.ts",
        'import { modelSchema } from "../catalog/schemas"; export const s = modelSchema;',
      ],
    ]);
    expect(
      analyzeArchitecture(allowedFiles, { exceptions: [] }).violations,
    ).toEqual([]);

    const blockedFiles = new Map([
      ["src/features/build/schemas.ts", "export const buildSchema = {};"],
      [
        "src/features/search/text-match.ts",
        'import { buildSchema } from "../build/schemas"; export const x = buildSchema;',
      ],
    ]);
    expect(
      analyzeArchitecture(blockedFiles, { exceptions: [] }).violations.map(
        (v) => v.rule,
      ),
    ).toEqual(["cross-feature-boundary"]);
  });
});

describe("limites arquiteturais — casos negativos", () => {
  it("bloqueia bypass por travessia em alias (@/lib/../mocks/...) e imports dinâmicos com asserção TS", () => {
    const cases = [
      'import { createCatalog } from "@/lib/../mocks/catalog";',
      'export { createCatalog } from "@/lib/../mocks/catalog";',
      'export const load = () => import("@/mocks/catalog" as const);',
      'export const loadParen = () => import(("@/lib/../mocks/catalog" satisfies string));',
      'export const loadReq = () => require("@/mocks/catalog" as const);',
    ];
    for (const code of cases) {
      const files = new Map([
        ["src/mocks/catalog.ts", "export const createCatalog = () => 1;"],
        ["src/features/showcase/queries.ts", code],
      ]);
      const { violations } = analyzeArchitecture(files, { exceptions: [] });
      expect(violations.map((v) => v.rule)).toContain("no-mocks-in-production");
    }
  });

  it("bloqueia runtime de feature em src/components/games/ via alias, relativo, reexportação e import dinâmico", () => {
    const cases = [
      'import { gameSchema } from "@/features/catalog/schemas";',
      'import { gameSchema } from "../../features/catalog/schemas";',
      'export { gameSchema } from "@/features/catalog/schemas";',
      'export const load = () => import("@/features/catalog/schemas");',
      'import type { Filter } from "@/features/showcase/schemas";',
    ];
    for (const code of cases) {
      const files = new Map([
        ["src/features/catalog/schemas.ts", "export const gameSchema = {};"],
        ["src/features/showcase/schemas.ts", "export type Filter = string;"],
        ["src/components/games/game-scenery.tsx", code],
      ]);
      const { violations } = analyzeArchitecture(files, { exceptions: [] });
      expect(violations.map((v) => v.rule)).toContain(
        "shared-component-feature-boundary",
      );
    }
  });

  it("bloqueia acoplamento entre features não autorizadas via alias, relativo, reexportação e import dinâmico", () => {
    const cases = [
      'import { GameScenery } from "@/features/showcase/game-scenery";',
      'import { GameScenery } from "../../showcase/game-scenery";',
      'export { GameScenery } from "@/features/showcase/game-scenery";',
      'export * from "../../showcase/game-scenery";',
      'export const load = () => import("@/features/showcase/game-scenery");',
      'export const loadRel = () => import("../../showcase/game-scenery");',
      'import type { ShowcaseFilters } from "@/features/showcase/schemas";',
      'export type { ShowcaseFilters } from "../../showcase/schemas";',
    ];
    for (const code of cases) {
      const files = new Map([
        [
          "src/features/showcase/game-scenery.tsx",
          "export function GameScenery() { return null; }",
        ],
        [
          "src/features/showcase/schemas.ts",
          "export type ShowcaseFilters = {};",
        ],
        ["src/features/guided-setup/form/view.tsx", code],
      ]);
      const { violations } = analyzeArchitecture(files, { exceptions: [] });
      expect(violations.map((v) => v.rule)).toContain("cross-feature-boundary");
    }
  });

  it("bloqueia subpaths de pacotes de UI e outras features dentro de src/features/catalog/", () => {
    const files = new Map([
      ["src/components/ui/button.tsx", "export const Button = () => null;"],
      [
        "src/features/catalog/bad.tsx",
        `
        import { jsx } from "react/jsx-runtime";
        import { hydrateRoot } from "react-dom/client";
        import Image from "next/image";
        import { Button } from "@/components/ui/button";
        import type { RadarCard } from "../radar/schemas";
        export const x = [jsx, hydrateRoot, Image, Button] as unknown as RadarCard;
        `,
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "catalog-no-jsx",
      "catalog-no-ui",
      "catalog-no-ui",
      "catalog-no-ui",
      "catalog-pure-domain",
      "catalog-pure-domain",
    ]);
  });

  it("bloqueia importação ascendente em src/lib/ e violação de fronteira em src/components/ui/", () => {
    const files = new Map([
      ["src/features/catalog/schemas.ts", "export type X = number;"],
      [
        "src/lib/bad.ts",
        'import type { X } from "@/features/catalog/schemas"; export type Y = X;',
      ],
      [
        "src/components/ui/bad.tsx",
        'import "server-only"; export * from "@/features/catalog/schemas";',
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "lib-no-upward-dependency",
      "components-no-server",
      "ui-boundary",
    ]);
  });

  it("bloqueia runtime de interface (mas não schemas puros) de features de UI em src/server/ e src/mocks/", () => {
    const files = new Map([
      [
        "src/features/showcase/controls.tsx",
        "export const Controls = () => null;",
      ],
      [
        "src/features/radar/offer-terms.tsx",
        "export const OfferTerms = () => null;",
      ],
      [
        "src/server/bad.ts",
        'export const load = () => import("@/features/showcase/controls");',
      ],
      [
        "src/mocks/bad.ts",
        'import { OfferTerms } from "../features/radar/offer-terms"; export const x = OfferTerms;',
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "server-no-ui-feature-runtime",
      "mocks-no-ui-feature-runtime",
    ]);
  });

  it("impede que schemas e cenários autorizados reexportem ou dependam de componentes de interface", () => {
    const files = new Map([
      ["src/components/ui/button.tsx", "export const Button = () => null;"],
      [
        "src/components/games/game-scenery.tsx",
        "export const GameScenery = () => null;",
      ],
      [
        "src/features/radar/offer-terms.tsx",
        "export const OfferTerms = () => null;",
      ],
      [
        "src/features/radar/ui-helper.ts",
        'export { createElement as formatUi } from "react";',
      ],
      [
        "src/features/radar/schemas.ts",
        `
        import type { ComponentProps } from "react";
        import Link from "next/link";
        import { Button } from "@/components/ui/button";
        export { GameScenery } from "@/components/games/game-scenery";
        export * from "./offer-terms";
        export { formatUi } from "./ui-helper";
        export const load = () => import("./offer-terms");
        export const leak = [Link, Button] as unknown as ComponentProps<"a">;
        `,
      ],
      [
        "src/features/radar/preview-scenarios.ts",
        'export { OfferTerms } from "./offer-terms";',
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
      "contract-no-ui",
    ]);
  });

  it("impede que regras do catálogo dependam da interface ou do ambiente via lib", () => {
    const files = new Map([
      ["src/features/catalog/availability.ts", 'import "@/lib/badge";'],
      ["src/lib/badge.ts", 'import "react"; import "./env/server";'],
      ["src/lib/env/server.ts", "export const config = {};"],
    ]);
    expect(
      analyzeArchitecture(files).violations.map(({ target }) => target),
    ).toEqual(["react", "src/lib/env/server.ts"]);
  });

  it("rastreia reexportações de interface por módulos intermediários do contrato", () => {
    const files = new Map([
      ["src/components/ui/button.tsx", "export const Button = () => null;"],
      [
        "src/features/recommendations/index.ts",
        'export { Button } from "@/components/ui/button";',
      ],
      [
        "src/features/showcase/schemas.ts",
        'export * from "../recommendations";',
      ],
      ["src/server/source.ts", 'export * from "@/features/showcase/schemas";'],
      [
        "src/features/radar/preview-scenarios.ts",
        'export * from "@/lib/icons";',
      ],
      ["src/lib/icons.ts", 'export { Radar } from "lucide-react";'],
    ]);
    const { violations } = analyzeArchitecture(files);
    expect(violations).toHaveLength(2);
    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: "contract-no-ui",
          target: "src/components/ui/button.tsx",
          message: expect.stringContaining(
            "src/features/showcase/schemas.ts -> src/features/recommendations/index.ts",
          ),
        }),
        expect.objectContaining({
          rule: "contract-no-ui",
          target: "lucide-react",
          message: expect.stringContaining(
            "src/features/radar/preview-scenarios.ts -> src/lib/icons.ts",
          ),
        }),
      ]),
    );
  });

  it.each([
    '"use client";',
    '"use server";',
    'import "server-only";',
    'import "client-only";',
  ])(
    "bloqueia auxiliares de contrato restritos ao runtime com %s",
    (boundary) => {
      const files = new Map([
        ["src/features/radar/schemas.ts", 'export * from "./runtime";'],
        [
          "src/features/radar/runtime.ts",
          `${boundary} export async function read() {}`,
        ],
      ]);
      expect(
        analyzeArchitecture(files).violations.map(({ rule }) => rule),
      ).toEqual(["contract-no-ui"]);
    },
  );

  it.each([
    "recommendations/queries",
    "search/identity-rules",
    "search/model-index",
    "search/normalize",
    "search/text-match",
    "showcase/queries",
    "guided-setup/consultation/attempt-lifecycle",
    "guided-setup/offers/offer-selection",
    "guided-setup/metrics/metric-attempt",
  ])("protege a regra pura %s de React indireto", (module) => {
    const files = new Map([
      [`src/features/${module}.ts`, 'import "@/lib/helper";'],
      ["src/lib/helper.ts", 'export { cache } from "react";'],
    ]);
    expect(analyzeArchitecture(files).violations).toMatchObject([
      { rule: "contract-no-ui", target: "react" },
    ]);
  });

  it("detecta ciclos envolvendo .mjs sem extensão e arquivos .js acompanhados de .d.ts", () => {
    const mjsCycle = new Map([
      [
        "src/features/catalog/a.mjs",
        'import { b } from "./b"; export const a = b;',
      ],
      [
        "src/features/catalog/b.mjs",
        'import { a } from "@/features/catalog/a"; export const b = a;',
      ],
    ]);
    expect(
      analyzeArchitecture(mjsCycle, { exceptions: [] }).violations.map((v) => [
        v.rule,
        v.mode,
      ]),
    ).toEqual([["runtime-file-cycle", "runtime"]]);

    const jsWithDeclarationCycle = new Map([
      [
        "src/features/catalog/a.js",
        'import { b } from "./b"; export const a = b;',
      ],
      [
        "src/features/catalog/a.d.ts",
        'import { b } from "./b"; export declare const a: typeof b;',
      ],
      [
        "src/features/catalog/b.js",
        'import { a } from "./a.js"; export const b = a;',
      ],
      [
        "src/features/catalog/b.d.ts",
        'import { a } from "./a"; export declare const b: typeof a;',
      ],
    ]);
    expect(
      analyzeArchitecture(jsWithDeclarationCycle, {
        exceptions: [],
      }).violations.map((v) => [v.rule, v.mode]),
    ).toEqual([
      ["runtime-file-cycle", "runtime"],
      ["type-file-cycle", "type"],
    ]);
  });

  it("detecta ciclos de execução e de tipo mesmo usando extensão .js para arquivos .ts", () => {
    const runtimeJsExtCycle = new Map([
      [
        "src/features/catalog/a.ts",
        'import { b } from "./b.js"; export const a = b;',
      ],
      [
        "src/features/catalog/b.ts",
        'import { a } from "./a.js"; export const b = a;',
      ],
    ]);
    expect(
      analyzeArchitecture(runtimeJsExtCycle, { exceptions: [] }).violations.map(
        (v) => [v.rule, v.mode],
      ),
    ).toEqual([["runtime-file-cycle", "runtime"]]);

    const typeJsExtCycle = new Map([
      [
        "src/features/catalog/a.ts",
        'import type { B } from "./b.js"; export type A = B;',
      ],
      [
        "src/features/catalog/b.ts",
        'import type { A } from "./a.js"; export type B = A;',
      ],
    ]);
    expect(
      analyzeArchitecture(typeJsExtCycle, { exceptions: [] }).violations.map(
        (v) => [v.rule, v.mode],
      ),
    ).toEqual([["type-file-cycle", "type"]]);

    const featureTypeCycleFiles = new Map([
      [
        "src/features/appearance/a.ts",
        'import type { B } from "@/features/navigation/b"; export type A = B;',
      ],
      [
        "src/features/navigation/b.ts",
        'import type { A } from "@/features/appearance/a"; export type B = A;',
      ],
    ]);
    expect(
      analyzeArchitecture(featureTypeCycleFiles, {
        exceptions: [
          {
            from: "src/features/appearance/a.ts",
            to: "src/features/navigation/b.ts",
            mode: "type",
            reason: "Teste de ciclo entre features",
          },
        ],
      }).violations.map((v) => [v.rule, v.mode]),
    ).toEqual([
      ["type-file-cycle", "type"],
      ["type-feature-cycle", "type"],
    ]);
  });

  it("detecta exceções temporárias obsoletas quando a dependência já foi removida", () => {
    const files = new Map([
      [
        "src/features/guided-setup/form/guided-preferences.tsx",
        "export const X = 1;",
      ],
    ]);
    const { violations } = analyzeArchitecture(files, {
      checkStaleExceptions: true,
      exceptions: [
        {
          from: "src/features/guided-setup/form/guided-preferences.tsx",
          to: "src/features/showcase/game-scenery.tsx",
          mode: "runtime",
          reason: "Temporário",
        },
      ],
    });
    expect(violations.map((v) => v.rule)).toEqual(["stale-exception"]);
  });

  it("extrai diretivas use client/use server e import = require (runtime e tipo)", () => {
    const code = `
      "use client";
      import legacy = require("./legacy");
      import type legacyType = require("./legacy-type");
      export const value = legacy;
      export type ValueType = typeof legacyType;
    `;
    const deps = extractDependencies("src/features/demo/client.ts", code);
    expect(
      deps.map(({ specifier, syntax, mode }) => [specifier, syntax, mode]),
    ).toEqual([
      ["use client", "directive", "runtime"],
      ["./legacy", "require", "runtime"],
      ["./legacy-type", "require", "type"],
    ]);
  });

  it("resolve módulos internos, diretórios index, declarações .d.ts e pacotes externos", () => {
    const known = new Set([
      "src/lib/helper.ts",
      "src/features/catalog/index.ts",
      "src/features/catalog/types.d.ts",
      "src/features/catalog/types.js",
    ]);
    expect(
      resolveModule("src/app/page.tsx", "react", known, "runtime"),
    ).toEqual({ kind: "external", specifier: "react" });
    expect(
      resolveModule("src/app/page.tsx", "@/lib/helper", known, "runtime"),
    ).toEqual({ kind: "internal", path: "src/lib/helper.ts" });
    expect(
      resolveModule(
        "src/features/showcase/q.ts",
        "../catalog",
        known,
        "runtime",
      ),
    ).toEqual({ kind: "internal", path: "src/features/catalog/index.ts" });
    expect(
      resolveModule(
        "src/features/showcase/q.ts",
        "../catalog/types",
        known,
        "runtime",
      ),
    ).toEqual({ kind: "internal", path: "src/features/catalog/types.js" });
    expect(
      resolveModule(
        "src/features/showcase/q.ts",
        "../catalog/types",
        known,
        "type",
      ),
    ).toEqual({ kind: "internal", path: "src/features/catalog/types.d.ts" });
  });

  it("bloqueia pacotes e camadas de UI em src/server/ e importação de src/app/ em features", () => {
    const files = new Map([
      ["src/app/layout.tsx", "export const Layout = () => null;"],
      ["src/components/ui/button.tsx", "export const Button = () => null;"],
      [
        "src/server/bad-ui.ts",
        `
        import "react";
        import "lucide-react";
        import { Layout } from "@/app/layout";
        import { Button } from "@/components/ui/button";
        export const leaked = [Layout, Button];
        `,
      ],
      [
        "src/features/home/bad-app.ts",
        'import { Layout } from "@/app/layout"; export const x = Layout;',
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "server-no-ui",
      "server-no-ui",
      "server-no-ui",
      "server-no-ui",
      "feature-no-app-import",
    ]);
  });

  it("bloqueia camadas privadas em src/components/games/ e libera mocks nos adaptadores autorizados", () => {
    const files = new Map([
      ["src/mocks/catalog.ts", "export const catalog = {};"],
      ["src/server/secret.ts", "export const secret = 1;"],
      ["src/lib/env/server.ts", "export const env = {};"],
      [
        "src/server/catalog/development-source.ts",
        'export { catalog } from "@/mocks/catalog";',
      ],
      [
        "src/features/radar/dal.ts",
        'export { catalog } from "@/mocks/catalog";',
      ],
      [
        "src/components/games/bad.tsx",
        `
        import { catalog } from "@/mocks/catalog";
        import { secret } from "@/server/secret";
        import { env } from "@/lib/env/server";
        export const leaked = [catalog, secret, env];
        `,
      ],
    ]);
    const { violations } = analyzeArchitecture(files, { exceptions: [] });
    expect(violations.map((v) => v.rule)).toEqual([
      "no-mocks-in-production",
      "shared-component-boundary",
      "shared-component-boundary",
    ]);
  });

  it("aplica exceções arquiteturais sem extensão e detecta ciclos de execução entre features", () => {
    const files = new Map([
      [
        "src/features/radar/a.ts",
        'import { b } from "@/features/showcase/b"; export const a = b;',
      ],
      [
        "src/features/showcase/b.ts",
        'import { a } from "@/features/radar/a"; export const b = a;',
      ],
    ]);
    const { violations } = analyzeArchitecture(files, {
      exceptions: [
        {
          from: "src/features/radar/a.ts",
          to: "src/features/showcase/b.ts",
          mode: "any",
          reason: "Teste",
        },
        {
          from: "src/features/showcase/b.ts",
          to: "src/features/radar/a.ts",
          mode: "runtime",
          reason: "Teste",
        },
      ],
      checkStaleExceptions: true,
    });
    expect(violations.map((v) => v.rule)).toEqual([
      "runtime-file-cycle",
      "runtime-feature-cycle",
    ]);
    expect(ALLOWED_FEATURE_DEPENDENCIES.catalog.size).toBe(0);
    expect(Array.isArray(TEMPORARY_EXCEPTIONS)).toBe(true);
  });
});

it("respeita os hosts opcionais de resolução de tipos e execução", () => {
  const virtual = {
    fileExists: (name) => name === "src/lib/virtual.ts",
    readFile: () => "",
  };
  const empty = { fileExists: () => false, readFile: () => "" };
  const hosts = { type: virtual, runtime: empty };
  expect(
    resolveModule(
      "src/app/page.tsx",
      "@/lib/virtual",
      new Set(),
      "type",
      hosts,
    ),
  ).toEqual({ kind: "internal", path: "src/lib/virtual.ts" });
  expect(
    resolveModule(
      "src/app/page.tsx",
      "@/lib/virtual",
      new Set(),
      "runtime",
      hosts,
    ),
  ).toEqual({ kind: "internal", path: "src/lib/virtual" });
});
