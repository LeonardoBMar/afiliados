import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pinnedNode = readFileSync(
  new URL("../.nvmrc", import.meta.url),
  "utf8",
).trim();
const major = pinnedNode.split(".")[0];
const engine = require("../package.json").engines.node;
const types = require("../node_modules/@types/node/package.json").version;

if (
  engine !== `${major}.x` ||
  process.versions.node.split(".")[0] !== major ||
  types.split(".")[0] !== major
) {
  throw new Error(
    `Alinhe a versão principal do Node.js. .nvmrc=${pinnedNode}, engines.node=${engine}, runtime=${process.versions.node}, @types/node=${types}.`,
  );
}

const tailwind = require("../node_modules/tailwindcss/package.json").version;
const loader =
  require("../node_modules/@tailwindcss/turbopack/package.json").version;
if (tailwind !== loader) {
  throw new Error(
    `Atualize tailwindcss (${tailwind}) e @tailwindcss/turbopack (${loader}) para a mesma versão.`,
  );
}
