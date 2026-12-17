import ts from "typescript";

export const DECLARATION_FILE = /\.d\.[cm]?ts$/;

function scriptKindFor(filePath) {
  if (filePath.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (filePath.endsWith(".jsx")) return ts.ScriptKind.JSX;
  return /\.[cm]?js$/.test(filePath) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
}

function unwrapExpression(node) {
  let current = node;
  while (
    current &&
    (ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isSatisfiesExpression(current) ||
      ts.isNonNullExpression(current))
  ) {
    current = current.expression;
  }
  return current;
}

function stringLiteralValue(node) {
  const current = unwrapExpression(node);
  if (!current) return null;
  if (
    ts.isStringLiteral(current) ||
    ts.isNoSubstitutionTemplateLiteral(current)
  )
    return current.text;
  return null;
}

function allElementsTypeOnly(bindings) {
  return Boolean(
    bindings &&
    bindings.elements.length > 0 &&
    bindings.elements.every((element) => element.isTypeOnly),
  );
}

function importDependency(node) {
  const clause = node.importClause;
  const namedTypeOnly = Boolean(
    clause &&
    !clause.name &&
    ts.isNamedImports(clause.namedBindings ?? {}) &&
    allElementsTypeOnly(clause.namedBindings),
  );
  const typeOnly = Boolean(clause?.isTypeOnly || namedTypeOnly);
  return {
    specifier: stringLiteralValue(node.moduleSpecifier),
    syntax: "import",
    mode: typeOnly ? "type" : "runtime",
  };
}

function exportDependency(node) {
  const namedTypeOnly = Boolean(
    node.exportClause &&
    ts.isNamedExports(node.exportClause) &&
    allElementsTypeOnly(node.exportClause),
  );
  const typeOnly = Boolean(node.isTypeOnly || namedTypeOnly);
  return {
    specifier: stringLiteralValue(node.moduleSpecifier),
    syntax: "reexport",
    mode: typeOnly ? "type" : "runtime",
  };
}

function callDependency(node) {
  const specifier = stringLiteralValue(node.arguments[0]);
  if (node.expression.kind === ts.SyntaxKind.ImportKeyword)
    return { specifier, syntax: "dynamic-import", mode: "runtime" };
  if (ts.isIdentifier(node.expression) && node.expression.text === "require")
    return { specifier, syntax: "require", mode: "runtime" };
  return null;
}

function extractNodeDependency(node) {
  if (ts.isImportDeclaration(node)) return importDependency(node);
  if (ts.isExportDeclaration(node) && node.moduleSpecifier)
    return exportDependency(node);
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  ) {
    return {
      specifier: stringLiteralValue(node.moduleReference.expression),
      syntax: "require",
      mode: node.isTypeOnly ? "type" : "runtime",
    };
  }
  if (ts.isCallExpression(node)) return callDependency(node);
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return {
      specifier: stringLiteralValue(node.argument.literal),
      syntax: "import-type",
      mode: "type",
    };
  }
  return null;
}

function recordDirectives(sourceFile, add) {
  for (const statement of sourceFile.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      break;
    const directive = statement.expression.text;
    if (directive === "use client" || directive === "use server")
      add(statement, {
        specifier: directive,
        syntax: "directive",
        mode: "runtime",
      });
  }
}

export function extractDependencies(filePath, content) {
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(filePath),
  );
  const dependencies = [];
  const isDeclaration = DECLARATION_FILE.test(filePath);
  const add = (node, entry) => {
    if (!entry?.specifier) return;
    const { line } = sourceFile.getLineAndCharacterOfPosition(
      node.getStart(sourceFile),
    );
    dependencies.push({
      specifier: entry.specifier,
      syntax: entry.syntax,
      mode: isDeclaration ? "type" : entry.mode,
      line: line + 1,
    });
  };

  function visit(node) {
    add(node, extractNodeDependency(node));
    ts.forEachChild(node, visit);
  }

  recordDirectives(sourceFile, add);
  visit(sourceFile);
  return dependencies;
}
