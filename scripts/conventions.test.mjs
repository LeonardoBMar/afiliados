import ts from "typescript";
import { modulePolicy } from "./audit-conventions.mjs";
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
      '"use client"; import {useState} from "react";import type {ReactNode} from "react";type ExampleProps={name:string};export function Example({name}:ExampleProps){const [value,setValue]=useState(name);return <button onClick={()=>setValue(name)}>{value}</button>}',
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
