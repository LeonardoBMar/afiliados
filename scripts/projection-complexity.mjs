import { builtinRules } from "eslint/use-at-your-own-risk";

const complexity = builtinRules.get("complexity");

function simpleField(property) {
  if (property.type !== "Property" || property.computed) return false;
  const value = property.value;
  if (["Literal", "Identifier"].includes(value.type)) return true;
  if (value.operator !== "??" || value.right.type !== "Literal") return false;
  const access = value.left.expression;
  return (
    value.left.type === "ChainExpression" &&
    access.type === "MemberExpression" &&
    access.optional &&
    !access.computed &&
    access.object.type === "Identifier"
  );
}

function returnedBy(object) {
  let owner = object.parent;
  while (
    ["TSAsExpression", "TSSatisfiesExpression", "TSTypeAssertion"].includes(
      owner.type,
    )
  )
    owner = owner.parent;
  if (owner.type === "ArrowFunctionExpression") return owner;
  if (
    owner.type !== "ReturnStatement" ||
    owner.parent.type !== "BlockStatement" ||
    owner.parent.body.length !== 1
  )
    return;
  const fn = owner.parent.parent;
  if (
    [
      "FunctionExpression",
      "FunctionDeclaration",
      "ArrowFunctionExpression",
    ].includes(fn.type)
  )
    return fn;
}
function isProjection(node) {
  const object = node.parent.parent;
  if (object.type !== "ObjectExpression") return false;
  const fn = returnedBy(object);
  return (
    fn?.params.every((param) => param.type === "Identifier") &&
    object.properties.every(simpleField)
  );
}

// Preserva os contadores do ESLint. Em uma projeção simples, o acesso
// opcional já contabiliza o campo. Não contar de novo seu valor padrão.
export const projectionComplexity = {
  meta: complexity.meta,
  create(context) {
    const visitors = complexity.create(context);
    return {
      ...visitors,
      LogicalExpression(node) {
        if (!isProjection(node)) visitors.LogicalExpression(node);
      },
    };
  },
};
