import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { TEST_FILE } from "./architecture/analyze-dependencies.mjs";

function rank(node) {
  if (!ts.isFunctionDeclaration(node)) return 0;
  if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
    return 1;
  return /^[A-Z]/.test(node.name?.text) ? 2 : 3;
}
function checkServer(file, root, fail) {
  const first = root.statements[0];
  const server =
    first &&
    ts.isExpressionStatement(first) &&
    first.expression.text === "use server";
  const privateImport = root.statements.some(
    (n) =>
      ts.isImportDeclaration(n) && n.moduleSpecifier.text === "server-only",
  );
  if (/\/actions\.ts$/.test(file) !== !!server)
    fail("actions.ts exige use server e vice-versa");
  if (/\/(dal|[^/]+\.server)\.ts$/.test(file) && !privateImport)
    fail("Falta server-only");
  if (
    privateImport &&
    file.startsWith("src/features/") &&
    !/(\/dal|\.server)\.ts$/.test(file)
  )
    fail("Privado de feature fora de dal.ts ou *.server.ts");
}
export function modulePolicy(file, root, fail) {
  checkServer(file, root, fail);
  if (/\/index\.[cm]?tsx?$/.test(file)) fail("Importe diretamente o módulo");
  if (file.endsWith(".tsx")) checkOrder(root, fail);
  if (file.includes("/api/") && /\/route(\.dev)?\.ts$/.test(file))
    checkApi(root, fail);
}
function checkApi(root, fail) {
  const headers = root.statements
    .filter(ts.isVariableStatement)
    .flatMap((n) => Array.from(n.declarationList.declarations))
    .find((d) => d.name.getText() === "headers")?.initializer;
  if (
    !headers ||
    !ts.isObjectLiteralExpression(headers) ||
    !headers.properties.some(noStore)
  )
    fail("Cabeçalho Cache-Control no-store ausente");
  function checkResponse(node) {
    if (
      (ts.isNewExpression(node) || ts.isCallExpression(node)) &&
      ["Response", "Response.json"].includes(node.expression.getText())
    ) {
      const options = node.arguments?.[1];
      if (
        !options ||
        !ts.isObjectLiteralExpression(options) ||
        !options.properties.some(
          (n) =>
            ts.isShorthandPropertyAssignment(n) && n.name.text === "headers",
        )
      )
        fail("Use headers em cada resposta");
    }
    ts.forEachChild(node, checkResponse);
  }
  checkResponse(root);
}
function noStore(n) {
  return (
    ts.isPropertyAssignment(n) &&
    n.name.text === "Cache-Control" &&
    n.initializer.text === "no-store"
  );
}
function checkOrder(root, fail) {
  let previous = 0;
  for (const node of root.statements) {
    if (ts.isEmptyStatement(node)) continue;
    const current = rank(node);
    if (current < previous) {
      fail("Ordem TSX: contratos, exports, componentes privados, auxiliares");
      return;
    }
    previous = current;
  }
}
function countFunction(node, add) {
  const name = node.name?.text ?? "";
  if (/^use[A-Z]/.test(name)) add("hooks");
  if (/^[A-Z]/.test(name)) add("components");
  add(ts.isSourceFile(node.parent) ? "topFunctions" : "localFunctions");
}
export function effectWithoutDependencies(node) {
  if (!ts.isCallExpression(node)) return false;
  const name = node.expression.getText();
  return (
    /^(React\.)?use(Layout)?Effect$/.test(name) &&
    (!node.arguments[1] || node.arguments[1].getText() === "undefined")
  );
}
function countCall(node, add) {
  const name = node.expression.getText();
  if (/^use[A-Z]/.test(name)) add(name);
  if (["fetch", "z.strictObject", "z.object"].includes(name)) add(name);
  if (
    ts.isPropertyAccessExpression(node.expression) &&
    ["parse", "safeParse"].includes(node.expression.name.text)
  )
    add(node.expression.name.text);
}
function countSyntax(node, add) {
  if (ts.isFunctionDeclaration(node)) countFunction(node, add);
  if (ts.isCallExpression(node)) countCall(node, add);
  if (
    ts.isVariableDeclaration(node) &&
    node.initializer &&
    ts.isArrowFunction(node.initializer)
  )
    add(
      ts.isSourceFile(node.parent.parent.parent) ? "topArrows" : "localArrows",
    );
  if (ts.isCatchClause(node))
    add(node.variableDeclaration ? "catchBinding" : "catchNoBinding");
  countTypes(node, add);
}
function countTypes(node, add) {
  if (ts.isImportSpecifier(node) && node.isTypeOnly) add("inlineType");
  if (ts.isImportDeclaration(node) && node.importClause?.isTypeOnly)
    add("importType");
  if (ts.isNonNullExpression(node)) add("nonNull");
  if (ts.isTypeAliasDeclaration(node)) add("type");
}
function isTypeOnlyAlias(checker, symbol) {
  const visited = new Set();
  while (
    symbol &&
    symbol.flags & ts.SymbolFlags.Alias &&
    !visited.has(symbol)
  ) {
    if (symbol.declarations?.every(ts.isTypeOnlyImportOrExportDeclaration))
      return true;
    visited.add(symbol);
    symbol = checker.getImmediateAliasedSymbol(symbol);
  }
  return false;
}

export function schemaViolations(checker, root) {
  const moduleSymbol = checker.getSymbolAtLocation(root);
  if (!moduleSymbol) return [];
  const names = [];
  for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
    if (symbol.name.endsWith("Schema") || isTypeOnlyAlias(checker, symbol))
      continue;
    const type = checker.getTypeOfSymbolAtLocation(symbol, root);
    if (type.getProperty("_zod") && type.getProperty("safeParse"))
      names.push(symbol.name);
  }
  return names;
}

function checkSchemaExports(violations) {
  const config = ts.getParsedCommandLineOfConfigFile(
    "tsconfig.json",
    {},
    ts.sys,
  );
  const source = path.resolve("src").replaceAll("\\", "/") + "/";
  const files = config.fileNames.filter(
    (file) => file.startsWith(source) && !TEST_FILE.test(file),
  );
  const program = ts.createProgram(files, config.options);
  const checker = program.getTypeChecker();
  for (const file of files) {
    for (const name of schemaViolations(checker, program.getSourceFile(file)))
      violations.push({
        file: path.relative(".", file),
        message: `Use o sufixo Schema no schema Zod exportado ${name}.`,
      });
  }
}

export function audit(directory) {
  const stats = {
    files: 0,
    topArrows: 0,
    localArrows: 0,
    inlineType: 0,
    nonNull: 0,
    useMemo: 0,
    useCallback: 0,
  };
  const violations = [];
  const effectsWithoutDependencies = [];
  function add(key) {
    stats[key] = (stats[key] ?? 0) + 1;
  }
  function visit(node) {
    if (effectWithoutDependencies(node)) {
      const root = node.getSourceFile();
      const { line } = root.getLineAndCharacterOfPosition(node.getStart());
      effectsWithoutDependencies.push({ file: root.fileName, line: line + 1 });
    }
    countSyntax(node, add);
    ts.forEachChild(node, visit);
  }
  for (const relative of readdirSync(path.join(directory, "src"), {
    recursive: true,
  })) {
    if (!/\.(?:ts|tsx|mts)$/.test(relative) || TEST_FILE.test(relative))
      continue;
    const file = "src/" + relative.replaceAll("\\", "/");
    const source = readFileSync(path.join(directory, file), "utf8");
    const root = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
    );
    add("files");
    if (source.startsWith('"use client"')) add("client");
    if (source.startsWith('"use server"')) add("server");
    if (source.includes('import "server-only"')) add("serverOnly");
    modulePolicy(file, root, (message) => violations.push({ file, message }));
    visit(root);
  }
  return { stats, violations, effectsWithoutDependencies };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = audit(process.cwd());
  checkSchemaExports(result.violations);
  console.log(JSON.stringify(result, null, 2));
  if (result.violations.length) process.exitCode = 1;
}
