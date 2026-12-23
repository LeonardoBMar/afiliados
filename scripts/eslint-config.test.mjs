import { ESLint } from "eslint";
import { expect, it } from "vitest";

const eslint = new ESLint();

it.each(["jsx", "tsx", "mjs"])(
  "aplica os limites de tamanho em scripts .%s",
  async (extension) => {
    const config = await eslint.calculateConfigForFile(
      "scripts/example." + extension,
    );
    expect(config.rules["max-lines"]).toMatchObject([2, { max: 400 }]);
    expect(config.rules["max-lines-per-function"]).toMatchObject([
      2,
      { max: extension === "mjs" ? 60 : 80 },
    ]);
  },
  30000,
);

async function lintSource(code) {
  const [result] = await eslint.lintText(code, {
    filePath: "src/features/product/describe.ts",
  });
  return result.messages.map(({ ruleId }) => ruleId);
}

it("permite mapear seis campos opcionais com valores padrão", async () => {
  expect(
    await lintSource(`
 type Item={name?:string;brand?:string;role?:string;model?:string;seller?:string;price?:string};
 export function describe(item?:Item){
 return {
 name:item?.name ?? "",
 brand:item?.brand ?? "",
 role:item?.role ?? "",
 model:item?.model ?? "",
 seller:item?.seller ?? "",
 price:item?.price ?? "",
 };
 }`),
  ).toEqual([]);
});

it("preserva o limite de dez caminhos em decisões de negócio", async () => {
  const cases = Array.from(
    { length: 10 },
    (_, i) => "if(value === " + i + ") return " + i,
  ).join(";\n");
  expect(
    await lintSource(
      "export function select(value:number){" + cases + ";return -1}",
    ),
  ).toEqual([expect.stringMatching(/complexity$/)]);
});

function projectionFields(length, fallback = '""') {
  return Array.from(
    { length },
    (_, i) => "field" + i + ": item?.name ?? " + fallback,
  ).join(",");
}
it("continua contando chamadas de recuperação e condições misturadas", async () => {
  const fields = projectionFields(6, "fallback()");
  expect(
    await lintSource(
      "export function describe(item:Item){return {" + fields + "}}",
    ),
  ).toContain("kuro/complexity");
});

it.each([
  ["export function example(){let a=0,b=0;return a+b}", "one-var"],
  [
    'import type { A } from "./types";import type { B } from "./types";export type Pair=[A,B]',
    "no-duplicate-imports",
  ],
  ["export function empty(){return new Array<string>()}", "kuro/conventions"],
])("bloqueia %s", async (code, rule) => {
  expect(await lintSource(code)).toContain(rule);
});
it("preserva tamanho de array explícito e separação de tipos", async () => {
  expect(
    await lintSource(
      'import { size } from "./types";import type { Row } from "./types";export function rows(){return new Array<Row>(size)}',
    ),
  ).toEqual([]);
});

it("conta todos os caminhos quando o mapeamento tem uma decisão adicional", async () => {
  const fields = projectionFields(6);
  expect(
    await lintSource(
      "export function describe(item:Item){if (!item) return null;return {" +
        fields +
        "}}",
    ),
  ).toContain("kuro/complexity");
});

it.each([9, 10])(
  "contabiliza um ponto por leitura com valor padrão em %d campos",
  async (count) => {
    const fields = projectionFields(count);
    const messages = await lintSource(
      "export function describe(item:Item){return {" + fields + "}}",
    );
    expect(messages).toEqual(count === 9 ? [] : ["kuro/complexity"]);
  },
);
it("preserva a ordem de imports com efeitos colaterais e o alias de produção", async () => {
  expect(
    await lintSource(
      'import "./z";import "./a";import { link } from "@/features/radar/radar-demo-link";export { link }',
    ),
  ).toEqual([]);
});

it.each(["as const", "satisfies Record<string,string>"])(
  "preserva a projeção com %s",
  async (annotation) => {
    const fields = projectionFields(6);
    expect(
      await lintSource(
        "export function describe(item:Item){return {" +
          fields +
          "} " +
          annotation +
          "}",
      ),
    ).toEqual([]);
  },
);
it("conta uma condição no valor padrão do parâmetro", async () => {
  const fields = projectionFields(6);
  expect(
    await lintSource(
      "export function describe(item=flag?a:b){return {" + fields + "}}",
    ),
  ).toContain("kuro/complexity");
});
