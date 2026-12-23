import { projectionComplexity } from "./scripts/projection-complexity.mjs";
import { conventions } from "./scripts/conventions.mjs";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import drizzle from "eslint-plugin-drizzle";
import tailwind from "eslint-plugin-better-tailwindcss";
import unusedImports from "eslint-plugin-unused-imports";

const envAccessMessage =
  "Acesse o ambiente somente no servidor via @/lib/env/server.";
const envSchemaMessage =
  "Importe o ambiente validado exclusivamente via @/lib/env/server.";
const uiBoundaryMessage =
  "Componentes compartilhados em src/components/{ui,games} não podem importar ambiente ou módulos exclusivos do servidor.";

const restrictedEnvImportPaths = [
  { name: "process", message: envAccessMessage },
  { name: "node:process", message: envAccessMessage },
  { name: "module", message: envAccessMessage },
  { name: "node:module", message: envAccessMessage },
  { name: "@/lib/env/schema", message: envSchemaMessage },
];

const restrictedEnvImportPatterns = [
  {
    group: [
      "**/lib/env/schema",
      "**/lib/env/schema.*",
      "**/env/schema",
      "**/env/schema.*",
    ],
    message: envSchemaMessage,
  },
];

const uiPrivatePaths = {
  regex: String.raw`(^|/)(server|dal)(/|\.|$)|^server-only$`,
  message: uiBoundaryMessage,
};

function restrictModuleCalls(pattern, message) {
  return [
    ["ImportExpression", "source"],
    ['CallExpression[callee.name="require"]', "arguments.0"],
  ].flatMap(([selector, argument]) => [
    {
      selector: `${selector}[${argument}.type="Literal"][${argument}.value=/${pattern}/]`,
      message,
    },
    {
      selector: `${selector}[${argument}.type="TemplateLiteral"][${argument}.quasis.length=1][${argument}.quasis.0.value.cooked=/${pattern}/]`,
      message,
    },
  ]);
}

const envSyntax = [
  {
    selector:
      'MemberExpression[object.property.name="process"][property.name="env"]',
    message: envAccessMessage,
  },
  {
    selector:
      'MemberExpression[property.name="process"] > :matches(TSAsExpression, TSTypeAssertion, TSNonNullExpression) Identifier[name=/^(globalThis|global|window|self)$/]',
    message: envAccessMessage,
  },
  {
    selector:
      'MemberExpression[computed=true][property.type="Literal"][property.value="process"]',
    message: envAccessMessage,
  },
  {
    selector:
      'MemberExpression[computed=true][property.type="TemplateLiteral"][property.quasis.length=1][property.quasis.0.value.cooked="process"]',
    message: envAccessMessage,
  },
  {
    selector:
      'VariableDeclarator[init.name=/^(globalThis|global|window|self)$/] > ObjectPattern > Property[key.name="process"]',
    message: envAccessMessage,
  },
  {
    selector:
      'VariableDeclarator[init.name=/^(globalThis|global|window|self)$/] > ObjectPattern > Property[key.value="process"]',
    message: envAccessMessage,
  },
  ...restrictModuleCalls("^(node:)?(process|module)$", envAccessMessage),
  ...restrictModuleCalls(
    String.raw`(^|\/)env\/schema(\.[cm]?[jt]s)?$`,
    envSchemaMessage,
  ),
  {
    selector:
      'VariableDeclarator:has(:matches(TSAsExpression, TSTypeAssertion, TSNonNullExpression, TSSatisfiesExpression) > Identifier[name=/^(globalThis|global|window|self)$/]) > ObjectPattern > :matches(Property[key.name="process"], Property[key.value="process"])',
    message: envAccessMessage,
  },
  {
    selector:
      'CallExpression[arguments.0.name=/^(globalThis|global|window|self)$/]:matches([arguments.1.value="process"], [arguments.1.quasis.length=1][arguments.1.quasis.0.value.cooked="process"])',
    message: envAccessMessage,
  },
];

const complexityIgnores = [
  "**/*.{test,spec,e2e}.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
  "**/*.d.{ts,mts,cts}",
];
const maxLines = (max) => [
  "error",
  { max, skipBlankLines: true, skipComments: true },
];

const drizzleOptions = {
  drizzleObjectName: ["db", "tx", "database", "getDatabase"],
};
const eslintConfig = defineConfig([
  {
    files: ["src/**/*.{ts,tsx}", "scripts/**/*.{ts,mjs}", "drizzle/**/*.ts"],
    plugins: { drizzle },
    rules: {
      "drizzle/enforce-delete-with-where": ["error", drizzleOptions],
      "drizzle/enforce-update-with-where": ["error", drizzleOptions],
    },
  },
  ...nextVitals,
  ...nextTs,
  {
    plugins: {
      "unused-imports": unusedImports,
      kuro: { rules: { conventions, complexity: projectionComplexity } },
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": "error",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "better-tailwindcss": tailwind },
    settings: {
      "better-tailwindcss": {
        entryPoint: "./src/styles/globals.css",
        selectors: {
          extends: [
            {
              kind: "variable",
              name: "^.+Classes$",
              match: [{ type: "objectValues" }],
            },
          ],
        },
      },
    },
    rules: {
      "better-tailwindcss/no-unknown-classes": [
        "error",
        { ignore: ["^light$"] },
      ],
      "better-tailwindcss/no-restricted-classes": [
        "error",
        {
          restrict: [
            {
              pattern: "\\[[^\\]]+\\](?!:)|-\\(--[^)]+\\)",
              message:
                "Utilize um token de DESIGN.md no lugar de um valor arbitrário.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    ignores: ["src/lib/env/server.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "process",
          message: envAccessMessage,
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: restrictedEnvImportPaths,
          patterns: restrictedEnvImportPatterns,
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: envAccessMessage,
        },
        {
          object: "globalThis",
          property: "process",
          message: envAccessMessage,
        },
        {
          object: "global",
          property: "process",
          message: envAccessMessage,
        },
        {
          object: "window",
          property: "process",
          message: envAccessMessage,
        },
        {
          object: "self",
          property: "process",
          message: envAccessMessage,
        },
      ],
      "no-restricted-syntax": ["error", ...envSyntax],
    },
  },
  {
    files: ["src/lib/env/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    ignores: ["src/lib/env/server.ts", "src/lib/env/schema.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: restrictedEnvImportPaths,
          patterns: [
            ...restrictedEnvImportPatterns,
            { group: ["**/schema", "**/schema.*"], message: envSchemaMessage },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...envSyntax,
        ...restrictModuleCalls(
          String.raw`(^|\/)schema(\.[cm]?[jt]s)?$`,
          envSchemaMessage,
        ),
      ],
    },
  },
  {
    files: ["src/components/{ui,games}/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: restrictedEnvImportPaths,
          patterns: [...restrictedEnvImportPatterns, uiPrivatePaths],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...envSyntax,
        ...restrictModuleCalls(
          uiPrivatePaths.regex.replaceAll("/", "\\/"),
          uiBoundaryMessage,
        ),
      ],
    },
  },
  prettier,
  {
    files: ["src/**/*.{ts,tsx,mts}"],
    ignores: ["**/*.{test,spec}.{ts,tsx,mts}"],
    rules: {
      "kuro/conventions": "error",
      "one-var": ["error", "never"],
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "separate-type-imports" },
      ],
      "@typescript-eslint/no-import-type-side-effects": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "prefer-template": "error",
      "no-nested-ternary": "error",
      "new-cap": ["error", { capIsNewExceptions: ["Inter", "JetBrains_Mono"] }],
      "sort-imports": [
        "error",
        { ignoreDeclarationSort: true, ignoreCase: true },
      ],
    },
  },
  {
    files: ["{src,scripts}/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    ignores: complexityIgnores,
    linterOptions: { noInlineConfig: true },
    rules: {
      "kuro/complexity": ["error", 10],
      "max-depth": ["error", 3],
      "max-params": ["error", 4],
      "max-lines-per-function": maxLines(60),
    },
  },
  {
    files: ["{src,scripts}/**/*.{jsx,tsx}"],
    ignores: complexityIgnores,
    rules: { "max-lines-per-function": maxLines(80) },
  },
  {
    files: [
      "src/**/*.{ts,tsx}",
      "scripts/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
    ],
    ignores: complexityIgnores,
    rules: { "max-lines": maxLines(400) },
  },
  {
    files: ["src/{lib,server}/**/*.{ts,tsx}"],
    ignores: complexityIgnores,
    rules: { "max-lines": maxLines(350) },
  },
  {
    files: ["src/features/guided-setup/**/*.{ts,tsx}"],
    ignores: complexityIgnores,
    rules: { "max-lines": maxLines(250) },
  },
  globalIgnores([
    ".agents/**",
    ".claude/**",
    ".gemini/**",
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
