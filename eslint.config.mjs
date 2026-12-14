import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import tailwind from "eslint-plugin-better-tailwindcss";
import unusedImports from "eslint-plugin-unused-imports";

const envAccessMessage =
  "Acesse o ambiente somente no servidor via @/lib/env/server.";
const envSchemaMessage =
  "Importe o ambiente validado exclusivamente via @/lib/env/server.";
const uiBoundaryMessage =
  "Primitivas em src/components/ui não podem importar ambiente ou módulos exclusivos do servidor.";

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

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: { "unused-imports": unusedImports },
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
    files: ["src/**/*.{js,jsx,mjs,ts,tsx,mts}"],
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
      "no-restricted-syntax": [
        "error",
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
        {
          selector:
            'ImportExpression[source.type="Literal"][source.value=/^(node:)?(process|module)$/]',
          message: envAccessMessage,
        },
        {
          selector:
            'ImportExpression[source.type="TemplateLiteral"][source.quasis.length=1][source.quasis.0.value.cooked=/^(node:)?(process|module)$/]',
          message: envAccessMessage,
        },
        {
          selector:
            'ImportExpression[source.type="Literal"][source.value=/(^@\\/lib\\/env\\/schema|\\/lib\\/env\\/schema)(\\.[cm]?[jt]s)?$/]',
          message: envSchemaMessage,
        },
        {
          selector:
            'CallExpression[callee.name="require"][arguments.0.type="Literal"][arguments.0.value=/^(node:)?(process|module)$/]',
          message: envAccessMessage,
        },
        {
          selector:
            'CallExpression[callee.name="require"][arguments.0.type="TemplateLiteral"][arguments.0.quasis.length=1][arguments.0.quasis.0.value.cooked=/^(node:)?(process|module)$/]',
          message: envAccessMessage,
        },
        {
          selector:
            'CallExpression[arguments.0.name=/^(globalThis|global|window|self)$/][arguments.1.type="Literal"][arguments.1.value="process"]',
          message: envAccessMessage,
        },
      ],
    },
  },
  {
    files: ["src/lib/env/**/*.{js,jsx,mjs,ts,tsx,mts}"],
    ignores: ["src/lib/env/server.ts", "src/lib/env/schema.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...restrictedEnvImportPaths,
            { name: "./schema", message: envSchemaMessage },
            { name: "./schema.ts", message: envSchemaMessage },
          ],
          patterns: restrictedEnvImportPatterns,
        },
      ],
    },
  },
  {
    files: ["src/components/ui/**/*.{js,jsx,mjs,ts,tsx,mts}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...restrictedEnvImportPaths,
            { name: "@/lib/env/server", message: uiBoundaryMessage },
          ],
          patterns: [
            ...restrictedEnvImportPatterns,
            {
              group: ["@/server/**", "**/server/**", "**/dal", "**/dal.*"],
              message: uiBoundaryMessage,
            },
          ],
        },
      ],
    },
  },
  prettier,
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
