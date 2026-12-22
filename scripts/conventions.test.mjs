import ts from "typescript";
import {
  schemaViolations,
  modulePolicy,
  effectWithoutDependencies,
} from "./audit-conventions.mjs";
import { Linter } from "eslint";
import parser from "@typescript-eslint/parser";
import { expect, it } from "vitest";
import { analyzeArchitecture } from "./check-architecture.mjs";
import { conventions } from "./conventions.mjs";
function lint(code, filename = "src/features/example/example.tsx") {
  return new Linter().verify(
    code,
    [
      {
        files: ["**/*.tsx", "**/*.ts"],
        languageOptions: {
          parser,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { local: { rules: { conventions } } },
        rules: { "local/conventions": "error" },
      },
    ],
    { filename },
  );
}
it.each([
  ['function Widget(){ return <button data-open=""/> }', "data-"],
  [
    "function Widget(){ return <div data-open={flag ? true : undefined}/> }",
    "data-",
  ],
  [
    'function Widget(){ return <div className="motion-reduce:transition-none"/> }',
    "motion-safe",
  ],
  ["function Widget(){ return <div aria-hidden={true}/> }", "aria-hidden"],
  [
    "function Widget(){return <div aria-controls={items.length ? id : undefined}/>}",
    "length",
  ],
  ["export function Field(props:Parameters<typeof useField>[0]){}", "Props"],
  ["export function Field(props:ReturnType<typeof useField>){}", "Props"],
  ["export function Field(){return <button onClick={reset}/>}", "use client"],
  ["function Widget(){return <a key={item.kind + item.id}/>}", "template"],
  [
    "function Widget(){return <div>{items.length && <button/>}</div>}",
    "length",
  ],
  ["function create(){return { close:()=>reset() }}", "método"],

  [
    'import {useState as state} from "react"; function Example(){state(1)}',
    "use client",
  ],
  ['import {x} from "../catalog/queries"', "@/"],
  ['function fail(){throw Error("falha")}', "new"],
  [
    '"use client";function Example(){const [count,change]=useState(0)}',
    "setValor",
  ],
  [
    '"use client";function Example(){const ref=useRef<Element|null>(null)}',
    "null",
  ],
  ["function Example(){return React.useState(0)}", "use client"],
  ['import {type Props} from "./x"', "import type"],
  ['"use client";function Example(){useEffect(async()=>{},[])}', "limpeza"],
  [
    "function Example(){return <input onChange={(event)=>read(event.target.value)}/>}",
    "currentTarget",
  ],
  [
    'import {BuildDevelopmentProvider} from "./build-development-provider"',
    "Turbopack",
  ],
  ["const Widget=()=>null", "function"],
  ["function Example(){return <div aria-hidden/>}", "aria-hidden"],
  ["function Example(){return <div {...{title}}/>}", "props"],
  [
    "function Example(){return <input onChange={(e)=>read(e.target.value)}/>}",
    "event",
  ],
  ['function Example(){return fetch("/api")}', "http"],
  ["const TIME_MS=10000", "camelCase"],
  ["export function Example({text}:{text:string}){return text}", "Props"],
  ['import {z} from "zod";import {a} from "react";', "Ordem"],
  ["export default function Example(){}", "default"],
])("bloqueia %s", (code, message) => {
  expect(lint(code).some((issue) => issue.message.includes(message))).toBe(
    true,
  );
});
it("aceita um componente cliente com props e import de tipo", () => {
  expect(
    lint(
      '"use client"; import {useState} from "react";import type {ReactNode} from "react";type ExampleProps={name:string};export function Example({name}:ExampleProps){const [value,setValue]=useState(name);return <button type="button" onClick={()=>setValue(name)}>{value}</button>}',
    ),
  ).toEqual([]);
});
it("recusa JSX mesmo sem imports no catálogo", () => {
  expect(
    analyzeArchitecture(
      new Map([
        [
          "src/features/catalog/view.tsx",
          "export function View(){return <div/>}",
        ],
      ]),
    ).violations,
  ).toContainEqual(expect.objectContaining({ rule: "catalog-no-jsx" }));
});
it.each([
  ["src/features/test/actions.ts", "export function load(){}", "use server"],
  ["src/features/test/query.server.ts", "export const value=1", "server-only"],
  ["src/features/test/private.ts", "import 'server-only'", "*.server.ts"],
  [
    "src/features/test/example.tsx",
    "function helper(){} export function Example(){}",
    "Ordem TSX",
  ],
  [
    "src/app/api/example/route.ts",
    "export function GET(){return Response.json({})}",
    "no-store",
  ],
  [
    "src/app/api/example/route.ts",
    'const headers={"Cache-Control":"no-store"};export function GET(){return new Response(null,{status:404})}',
    "cada resposta",
  ],
])("verifica o contrato de %s", (file, source, expected) => {
  const errors = [];
  modulePolicy(
    file,
    ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true),
    (message) => errors.push(message),
  );
  expect(errors.some((message) => message.includes(expected))).toBe(true);
});

it.each([
  ["function View(){return <button type={undefined}/>}", "type"],
  ['function View(){return <button type=""/>}', "type"],
  ["function empty(){return new Array<string>()}", "literal de array"],
  ["export function View(){return <button>Ir</button>}", "type"],
  [
    '"use client";function Example(){useRef<string|undefined>(undefined)}',
    "undefined",
  ],
  [
    "export function read(){}",
    "retorno",
    "src/features/product/reader.server.ts",
  ],
  ['import {key} from "@/lib/keys"', "relativo", "src/lib/metrics.ts"],
  [
    'import image from "@/components/games/covers/game.jpg"',
    "relativo",
    "src/components/games/art.tsx",
  ],
  ['function read(){window.fetch("/api")}', "http"],
  ['function read(){globalThis["fetch"]("/api")}', "http"],
  ['"use client";export function useOffer(){return useState(0)}', "hooks"],
])("recusa %s", (code, message, file) => {
  expect(lint(code, file).map((issue) => issue.message)).toEqual(
    expect.arrayContaining([expect.stringContaining(message)]),
  );
});
it.each([
  ['export function View(){return <button type="submit">Ir</button>}'],
  [
    'export function read(cache:{fetch(id:string):string}){return cache.fetch("id")}',
  ],
  [
    '"use client";export function useOffer(){const offer=useContext(OfferContext);if(!offer)throw new Error("Ausente");return offer}',
  ],
  ['"use client";function Example(){useRef<string|undefined>("valor")}'],
  [
    'import {token} from "@/components/ui/token"',
    "src/components/games/art.tsx",
  ],
  [
    'export function read():string{return "ok"}',
    "src/features/product/reader.server.ts",
  ],
])("preserva uso legítimo em %s", (code, file) => {
  expect(lint(code, file)).toEqual([]);
});

it.each([
  ["useEffect(work)", true],
  ["React.useLayoutEffect(work)", true],
  ["useEffect(work, [])", false],
  ["useLayoutEffect(work, [selection])", false],
  ["useLayoutEffect(work, undefined)", true],
  ["useCallback(work)", false],
])("identifica efeitos para revisão em %s", (code, expected) => {
  const root = ts.createSourceFile(
    "example.ts",
    code,
    ts.ScriptTarget.Latest,
    true,
  );
  expect(effectWithoutDependencies(root.statements[0].expression)).toBe(
    expected,
  );
});

it("reconhece função exportada por nome na fronteira do servidor", () => {
  expect(
    lint(
      "function read(){return 1} export {read as get}",
      "src/features/test/read.server.ts",
    ),
  ).toContainEqual(
    expect.objectContaining({ message: expect.stringContaining("retorno") }),
  );
});
it("preserva inferência em auxiliar privado da fronteira", () => {
  expect(
    lint(
      "function read(){return 1} export function get():number{return read()}",
      "src/features/test/read.server.ts",
    ),
  ).toEqual([]);
});
it("bloqueia hooks sem relação com o contexto lido", () => {
  expect(
    lint(
      '"use client"; export function useOffer(){const offer=useContext(OfferContext); useEffect(track, []); return offer}',
    ),
  ).toContainEqual(
    expect.objectContaining({ message: expect.stringContaining("hooks") }),
  );
});

it.each([
  [
    '"use client";export function useOffer(){const offer=useContext(OfferContext);throw offer}',
    "hooks",
  ],
  ["export function empty(){return Array<string>()}", "literal de array"],
  [
    "export const read = function read(){ return 1; }",
    "function",
    "src/features/product/read.server.ts",
  ],
  [
    "const read = function(){return 1}; export {read}",
    "function",
    "src/features/product/read.server.ts",
  ],
  ['function get(){return globalThis.window.fetch("/api")}', "http"],
])("recusa o caso da revisão %s", (code, message, file) => {
  expect(lint(code, file)).toContainEqual(
    expect.objectContaining({ message: expect.stringContaining(message) }),
  );
});
it("reconhece self definido no escopo local", () => {
  expect(
    lint(
      'export function read(self:{fetch(id:string):string}){return self.fetch("id")}',
    ),
  ).toEqual([]);
});

it("distingue schemas Zod exportados de tabelas, tipos e dados já validados", () => {
  const file = "contracts.ts";
  const code = `
 import { z } from "zod";
 const local=z.string();
 export const nameSchema=local;
 export const labels={name:local};
 export const parsed=local.parse("ok");
 export const title=local.optional();
 export type Name=z.infer<typeof local>;
 export {local as alias};
 export type {local as Contract};
 `;
  const options = {
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    skipLibCheck: true,
    strict: true,
  };
  const host = ts.createCompilerHost(options);
  const read = host.readFile;
  const exists = host.fileExists;
  const barrel = "index.ts";
  const exports = `
 import type { nameSchema } from "./contracts.js";
 export { nameSchema as OnlyType };
 export { nameSchema as runtime } from "./contracts.js";
 `;
  host.fileExists = (name) => name.endsWith("/contracts.ts") || exists(name);
  host.readFile = (name) => {
    if (name === barrel) return exports;
    if (name === file || name.endsWith("/contracts.ts")) return code;
    return read(name);
  };
  const program = ts.createProgram([file, barrel], options, host);
  expect(
    schemaViolations(program.getTypeChecker(), program.getSourceFile(barrel)),
  ).toEqual(["runtime"]);
  expect(
    schemaViolations(
      program.getTypeChecker(),
      program.getSourceFile(file),
    ).sort(),
  ).toEqual(["alias", "title"]);
});
it("reutiliza PageSearchParams somente em páginas de desenvolvimento", () => {
  const page = "src/app/(dev)/demo/page.dev.tsx";
  const raw =
    "type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }";
  expect(
    lint(raw, page).some((m) => m.message.includes("PageSearchParams")),
  ).toBe(true);
  expect(lint(raw, "src/features/example/gateway.ts")).toEqual([]);
  expect(
    lint("type Props = { searchParams: Promise<PageSearchParams> }", page),
  ).toEqual([]);
});
it("identifica start ambíguo somente na transição do React", () => {
  function check(binding) {
    return lint(
      `"use client"; import { useTransition } from "react"; function Panel(){const [pending, ${binding}]=useTransition();return null;}`,
    ).filter((m) => m.message.includes("startTransition"));
  }
  expect(
    lint(
      '"use client"; import * as React from "react";function Panel(){const [pending,start]=React.useTransition();return null;}',
    ).some((m) => m.message.includes("startTransition")),
  ).toBe(true);
  expect(check("start")).toHaveLength(1);
  expect(check("startTransition")).toHaveLength(0);
  expect(check("startNavigation")).toHaveLength(0);
  expect(
    lint(
      '"use client"; import {useTransition} from "./timer";function Timer(){const [time,start]=useTransition();return null;}',
    ).filter((m) => m.message.includes("startTransition")),
  ).toHaveLength(0);
  expect(
    lint(
      '"use client";function Timer(){ const [time,start]=useTimer(); return null; }',
    ),
  ).toEqual([]);
});
