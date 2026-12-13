import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import tailwind from "eslint-plugin-better-tailwindcss";
import unusedImports from "eslint-plugin-unused-imports";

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
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Acesse o ambiente somente no servidor via @/lib/env/server.",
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
