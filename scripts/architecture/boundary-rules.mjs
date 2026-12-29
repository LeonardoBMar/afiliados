export const CODE_EXTENSIONS = /\.[cm]?[jt]sx?$/;
export const PURE_CONTRACT = /(?:^|\/)(?:[\w-]+-)?(?:schemas|scenarios)\.ts$/;

const PURE_DOMAIN_MODULES = new Set([
  "src/features/recommendations/queries.ts",
  "src/features/search/identity-rules.ts",
  "src/features/search/model-index.ts",
  "src/features/search/normalize.ts",
  "src/features/search/text-match.ts",
  "src/features/showcase/queries.ts",
  "src/features/guided-setup/consultation/attempt-lifecycle.ts",
  "src/features/guided-setup/offers/offer-selection.ts",
  "src/features/guided-setup/metrics/metric-attempt.ts",
]);

export function isPureModule(file) {
  return (
    PURE_CONTRACT.test(file) ||
    file.startsWith("src/features/catalog/") ||
    PURE_DOMAIN_MODULES.has(file)
  );
}

const CATALOG_UI_PACKAGES = ["react", "react-dom", "lucide-react", "next"];
export const CONTRACT_RESTRICTED_PACKAGES = [
  ...CATALOG_UI_PACKAGES,
  "client-only",
  "server-only",
];
const SERVER_UI_PACKAGES = ["react", "react-dom", "lucide-react"];
const UI_FEATURES = new Set([
  "appearance",
  "design-system",
  "footer",
  "guided-personalization",
  "guided-setup",
  "home",
  "institutional",
  "navigation",
  "product",
  "product-personalization",
  "radar",
  "showcase",
]);
const ALLOWED_MOCK_ADAPTERS = new Set([
  "src/server/catalog/development-source.ts",
  "src/server/build/development-fixtures.ts",
  "src/features/radar/dal.ts",
]);

export const ALLOWED_FEATURE_DEPENDENCIES = {
  admin: new Set(["catalog"]),
  appearance: new Set(),
  build: new Set(["catalog"]),
  catalog: new Set(),
  "design-system": new Set(["appearance", "footer", "home", "navigation"]),
  footer: new Set(["appearance"]),
  "guided-personalization": new Set([
    "build",
    "catalog",
    "guided-setup",
    "search",
  ]),
  "guided-setup": new Set(["catalog", "recommendations"]),
  home: new Set(["navigation"]),
  institutional: new Set(["appearance"]),
  navigation: new Set(["appearance"]),
  product: new Set(["catalog"]),
  "product-personalization": new Set(["product", "build", "recommendations"]),
  radar: new Set(["catalog"]),
  recommendations: new Set(["catalog"]),
  search: new Set(["catalog"]),
  showcase: new Set(["catalog", "recommendations"]),
};

export const TEMPORARY_EXCEPTIONS = [
  {
    from: "src/features/radar/radar-demo-link.tsx",
    to: "src/features/showcase/filters.ts",
    mode: "runtime",
    reason: "Temporário de demonstração até /busca ficar disponível em M04.",
  },
];

export function matchesPackage(specifier, packages) {
  return packages.some(
    (name) => specifier === name || specifier.startsWith(`${name}/`),
  );
}

export function classifyPath(filePath) {
  if (filePath.startsWith("src/app/")) return { layer: "app" };
  if (filePath.startsWith("src/components/ui/"))
    return { layer: "components-ui" };
  if (filePath.startsWith("src/components/"))
    return { layer: "components-shared", group: filePath.split("/")[2] ?? "" };
  if (filePath.startsWith("src/lib/"))
    return { layer: "lib", env: filePath.startsWith("src/lib/env/") };
  if (filePath.startsWith("src/server/")) return { layer: "server" };
  if (filePath.startsWith("src/mocks/")) return { layer: "mocks" };
  if (filePath.startsWith("src/features/"))
    return { layer: "feature", feature: filePath.split("/")[2] ?? "" };
  return { layer: "other" };
}

export function matchesException(from, to, mode, exceptions) {
  return exceptions.find(
    (item) =>
      item.from === from &&
      (item.to === to || item.to.replace(CODE_EXTENSIONS, "") === to) &&
      (item.mode === mode || item.mode === "any"),
  );
}

export function isBlockedContractTarget(toPath) {
  const toInfo = classifyPath(toPath);
  const blockedLayer =
    ["app", "components-ui", "components-shared", "server"].includes(
      toInfo.layer,
    ) ||
    (toInfo.layer === "lib" && toInfo.env);
  return blockedLayer || /\.[jt]sx$/.test(toPath);
}

export function checkExternal(fromInfo, dependency) {
  if (
    fromInfo.layer === "feature" &&
    fromInfo.feature === "catalog" &&
    matchesPackage(dependency.specifier, CATALOG_UI_PACKAGES)
  ) {
    return [
      "catalog-no-ui",
      `src/features/catalog/ não pode depender de pacote de apresentação (${dependency.specifier}).`,
    ];
  }
  const isSharedComponent =
    fromInfo.layer === "components-ui" ||
    fromInfo.layer === "components-shared";
  if (isSharedComponent && dependency.specifier === "server-only") {
    return [
      "components-no-server",
      `Componentes compartilhados não podem importar ${dependency.specifier}.`,
    ];
  }
  if (
    fromInfo.layer === "server" &&
    matchesPackage(dependency.specifier, SERVER_UI_PACKAGES)
  ) {
    return [
      "server-no-ui",
      `src/server/ não pode depender de pacote de UI (${dependency.specifier}).`,
    ];
  }
  return null;
}

function isPrivateLayer(info) {
  return (
    info.layer === "app" ||
    info.layer === "server" ||
    info.layer === "mocks" ||
    (info.layer === "lib" && info.env)
  );
}

function checkMockBoundary({ fromFile, fromInfo, toPath, toInfo }) {
  if (
    toInfo.layer === "mocks" &&
    fromInfo.layer !== "mocks" &&
    !ALLOWED_MOCK_ADAPTERS.has(fromFile)
  ) {
    return [
      "no-mocks-in-production",
      `Código de produção fora de adaptadores autorizados não pode importar ${toPath}.`,
    ];
  }
  return null;
}

function checkLibraryBoundary({ fromInfo, toPath, toInfo }) {
  if (
    fromInfo.layer === "lib" &&
    toInfo.layer !== "lib" &&
    toInfo.layer !== "other"
  ) {
    return [
      "lib-no-upward-dependency",
      `src/lib/ não pode depender de ${toPath}.`,
    ];
  }
  return null;
}

function checkUiComponentBoundary({ fromInfo, toPath, toInfo }) {
  if (fromInfo.layer !== "components-ui") return null;
  if (isPrivateLayer(toInfo) || toInfo.layer === "feature")
    return [
      "ui-boundary",
      `src/components/ui/ não pode depender de ${toPath}.`,
    ];
  return null;
}

function checkSharedComponentBoundary({
  fromInfo,
  toPath,
  toInfo,
  dependency,
}) {
  if (fromInfo.layer !== "components-shared") return null;
  if (isPrivateLayer(toInfo)) {
    return [
      "shared-component-boundary",
      `src/components/${fromInfo.group}/ não pode depender de ${toPath}.`,
    ];
  }
  if (toInfo.layer !== "feature") return null;
  const allowedType =
    fromInfo.group === "games" &&
    dependency.mode === "type" &&
    toPath.startsWith("src/features/catalog/");
  if (allowedType) return null;
  const message =
    dependency.mode === "runtime"
      ? `src/components/${fromInfo.group}/ não pode importar código em execução de feature (${toPath}).`
      : `src/components/${fromInfo.group}/ só pode importar tipos do catálogo, não de ${toPath}.`;
  return ["shared-component-feature-boundary", message];
}

function checkServerOrMockBoundary({ fromInfo, toPath, toInfo, dependency }) {
  if (fromInfo.layer !== "server" && fromInfo.layer !== "mocks") return null;
  if (
    fromInfo.layer === "server" &&
    ["app", "components-ui", "components-shared"].includes(toInfo.layer)
  ) {
    return ["server-no-ui", `src/server/ não pode depender de ${toPath}.`];
  }
  if (
    toInfo.layer === "feature" &&
    dependency.mode === "runtime" &&
    UI_FEATURES.has(toInfo.feature) &&
    !PURE_CONTRACT.test(toPath)
  ) {
    return [
      `${fromInfo.layer}-no-ui-feature-runtime`,
      `src/${fromInfo.layer}/ não pode importar runtime de interface da feature ${toInfo.feature} (${toPath}); use tipos ou schemas puros.`,
    ];
  }
  return null;
}

function checkFeatureAppBoundary({ fromInfo, toPath, toInfo }) {
  if (fromInfo.layer === "feature" && toInfo.layer === "app") {
    return [
      "feature-no-app-import",
      `Feature ${fromInfo.feature} não pode importar de src/app/ (${toPath}).`,
    ];
  }
  return null;
}

function checkCatalogDomainBoundary({ fromInfo, toPath, toInfo }) {
  if (fromInfo.layer !== "feature" || fromInfo.feature !== "catalog")
    return null;
  const blockedLayer = [
    "components-ui",
    "components-shared",
    "server",
  ].includes(toInfo.layer);
  const otherFeature =
    toInfo.layer === "feature" && toInfo.feature !== "catalog";
  if (blockedLayer || otherFeature) {
    return [
      "catalog-pure-domain",
      `src/features/catalog/ deve permanecer independente de apresentação, servidor e outras features (${toPath}).`,
    ];
  }
  return null;
}

function checkCrossFeatureBoundary({
  fromFile,
  fromInfo,
  toPath,
  toInfo,
  dependency,
  exceptions,
}) {
  if (
    fromInfo.layer !== "feature" ||
    toInfo.layer !== "feature" ||
    toInfo.feature === fromInfo.feature
  )
    return null;
  const allowed = ALLOWED_FEATURE_DEPENDENCIES[fromInfo.feature];
  if (
    allowed?.has(toInfo.feature) ||
    matchesException(fromFile, toPath, dependency.mode, exceptions)
  )
    return null;
  return [
    "cross-feature-boundary",
    `Dependência ${dependency.mode} não autorizada entre features: ${fromInfo.feature} -> ${toInfo.feature} (${toPath}).`,
  ];
}

const INTERNAL_RULES = [
  checkMockBoundary,
  checkLibraryBoundary,
  checkUiComponentBoundary,
  checkSharedComponentBoundary,
  checkServerOrMockBoundary,
  checkFeatureAppBoundary,
  checkCatalogDomainBoundary,
  checkCrossFeatureBoundary,
];

export function checkInternal(context) {
  for (const rule of INTERNAL_RULES) {
    const violation = rule(context);
    if (violation) return violation;
  }
  return null;
}
