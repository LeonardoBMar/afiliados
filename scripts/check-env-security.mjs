import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runCanaryBuildCheck } from "./security/check-build-canary.mjs";
import { checkEslintEnvGuards } from "./security/check-eslint-guards.mjs";
import { checkSchemaContract } from "./security/check-schema.mjs";
import { checkServerOnlyBoundaries } from "./security/check-server-only.mjs";

export {
  checkEslintEnvGuards,
  checkSchemaContract,
  checkServerOnlyBoundaries,
  runCanaryBuildCheck,
};

async function main() {
  checkSchemaContract();
  await checkEslintEnvGuards();
  checkServerOnlyBoundaries();

  if (process.argv.includes("--build-canary")) {
    runCanaryBuildCheck();
  }

  console.log(
    "Segurança de ambiente verificada: schema, regras do ESLint e fronteiras server-only.",
  );
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
