import path from "node:path";

const clientCalls = /^(use[A-Z]|createPortal$|flushSync$|createContext$)/;
function importKey(node) {
  const source = node.source.value;
  if (!node.specifiers.length) return "";
  if (node.importKind === "type") return "3" + source;
  if (source.startsWith(".")) return "2" + source;
  if (source.startsWith("@/")) return "1" + source;
  return "0" + source;
}
function importPolicy(file, node, report) {
  const source = node.source.value;
  if (node.specifiers.some((item) => item.importKind === "type"))
    report(node, "Separe import type do import de valores.");
  if (
    source.startsWith(".") &&
    /\/(build-development-provider|radar-demo-link)$/.test(source)
  )
    report(node, "Use o alias de produção do Turbopack.");
  const feature = file.match(/\/src\/features\/([^/]+)\//)?.[1];
  if (!feature) return;
  const prefix = "/src/features/" + feature + "/";
  if (
    source.startsWith("@/features/" + feature + "/") &&
    source !== "@/features/radar/radar-demo-link"
  )
    report(node, "Use caminho relativo na própria feature.");
  if (
    source.startsWith(".") &&
    !path.posix.join(path.posix.dirname(file), source).includes(prefix)
  )
    report(node, "Use @/ ao sair da feature.");
}
function checkImports(program, report, context) {
  let group = [];
  function flush() {
    const sorted = [...group].sort((a, b) =>
      importKey(a).localeCompare(importKey(b), "en"),
    );
    if (sorted.some((item, i) => item !== group[i])) {
      const source = context.sourceCode;
      const first = group[0];
      const last = group.at(-1);
      const range = [first.range[0], last.range[1]];
      const commented = source
        .getAllComments()
        .some((c) => c.range[0] >= range[0] && c.range[1] <= range[1]);
      report(
        first,
        "Ordem dos imports: pacotes, aliases, relativos e tipos.",
        commented
          ? undefined
          : (fixer) =>
              fixer.replaceTextRange(
                range,
                sorted.map((x) => source.getText(x)).join("\n"),
              ),
      );
    }
    group = [];
  }
  for (const node of program.body) {
    if (node.type !== "ImportDeclaration" || !importKey(node)) flush();
    else group.push(node);
  }
  flush();
}
function derivedProps(props) {
  const type = props?.type === "TSIndexedAccessType" ? props.objectType : props;
  return ["ReturnType", "Parameters"].includes(type?.typeName?.name);
}
function propsType(node) {
  return node.params[0]?.typeAnnotation?.typeAnnotation;
}
function checkProps(node, file, exported, report) {
  if (!file.endsWith(".tsx") || !/^([A-Z])/.test(node.id.name)) return;
  const props = propsType(node);
  if (exported && derivedProps(props))
    report(node, "Declare um contrato NomeProps.");
  if (
    props?.type === "TSTypeLiteral" &&
    (exported || props.members.length >= 3)
  )
    report(node, "Extraia um tipo NomeProps.");
}
function readsContext(node) {
  return node.body?.body.some((s) => s.argument?.callee?.name === "useContext");
}
function checkFunction(node, file, report) {
  const name = node.id?.name;
  if (!name) return;
  const exported = node.parent.type.startsWith("Export");
  checkProps(node, file, exported, report);
  if (exported && /^use[A-Z]/.test(name) && !file.includes("/use-")) {
    if (!readsContext(node))
      report(node, "Exporte hooks de use-*.ts ou do módulo de contexto.");
  }
  if (exported && /\/(actions|dal)\.ts$/.test(file) && !node.returnType)
    report(node, "Declare o retorno da fronteira.");
}
function checkHandler(node, report, client) {
  if (!client) report(node, 'Declare "use client" para interações.');
  const param = node.value?.expression?.params?.[0];
  if (param?.name === "e") report(node, "Nomeie o evento event.");
}
function implicitBoolean(value) {
  return !value || value.expression?.value === true;
}
function checkPresence(node, report) {
  if (!node.value) return;
  const expression = node.value.expression;
  if (
    node.value.value === "" ||
    expression?.value === true ||
    (expression?.consequent?.value === true &&
      expression.alternate?.name === "undefined")
  )
    report(node, "Use data-flag ou data-flag={condition || undefined}.");
}
function checkJsx(node, report, client) {
  const name = node.name.name;
  if (/^data-/.test(name)) checkPresence(node, report);
  if (name === "aria-hidden" && implicitBoolean(node.value))
    report(node, 'Use aria-hidden="true".');
  if (name === "key" && node.value?.expression?.operator === "+")
    report(node, "Use template na chave.");
  if (/^on[A-Z]/.test(name)) checkHandler(node, report, client);
}
function checkVariable(node, report) {
  if (node.init?.type === "ArrowFunctionExpression")
    report(node, "Declare funções nomeadas com function.");
  if (node.id.name && /^[A-Z][A-Z_0-9]{2,}$/.test(node.id.name))
    report(node, "Prefira camelCase para constantes.");
  if (node.init?.callee?.name === "useState") checkState(node, report);
}
function checkState(node, report) {
  const [field, setter] = node.id.elements ?? [];
  if (
    field?.name &&
    setter?.name &&
    setter.name !== "set" + field.name[0].toUpperCase() + field.name.slice(1)
  )
    report(node, "Use [valor, setValor].");
  if (
    ["NewExpression", "CallExpression"].includes(node.init.arguments[0]?.type)
  )
    report(node, "Inicialize useState de forma lazy.");
}
function checkRef(node, report) {
  if (
    node.arguments[0]?.value === null &&
    node.typeArguments?.params[0]?.types?.some(
      (t) => t.type === "TSNullKeyword",
    )
  )
    report(node, "Remova null redundante em useRef<T>(null).");
}
function checkThrow(node, report) {
  if (
    node.argument?.type === "CallExpression" &&
    /Error$/.test(node.argument.callee.name)
  )
    report(node, "Construa erros com new.");
}
function checkMember(node, report) {
  if (
    node.property.name === "value" &&
    node.object.property?.name === "target" &&
    node.object.object?.name === "event"
  )
    report(node, "Leia event.currentTarget.value no campo.");
}
function callName(callee, bindings) {
  return bindings.get(callee.name) ?? callee.name ?? callee.property?.name;
}
function inspectCall(node, { file, client, bindings }, report) {
  const name = callName(node.callee, bindings);
  if (name === "useEffect" && node.arguments[0]?.async)
    report(node, "Use efeito síncrono com limpeza.");
  if (name === "fetch" && !file.endsWith("/src/lib/http.ts"))
    report(node, "Centralize fetch em @/lib/http.");
  if (!client && clientCalls.test(name))
    report(node, 'Declare "use client" no início do módulo.');
  if (name === "useRef") checkRef(node, report);
}
function objectStyle(report) {
  return {
    Property(node) {
      if (
        node.parent.parent?.type === "ReturnStatement" &&
        node.value.type === "ArrowFunctionExpression"
      )
        report(node, "Retorne método ou referência.");
    },
    ConditionalExpression(node) {
      if (
        node.parent.type === "JSXExpressionContainer" &&
        node.test.property?.name === "length"
      )
        report(node, "Compare length explicitamente.");
    },
    LogicalExpression(node) {
      if (
        node.operator === "&&" &&
        node.parent.type === "JSXExpressionContainer" &&
        node.left.property?.name === "length"
      )
        report(node, "Compare length explicitamente.");
    },
  };
}
function checkLiteral(node, report) {
  if (typeof node.value === "string" && node.value.includes("motion-reduce:"))
    report(node, "Use a variante motion-safe para ativar movimento.");
  if (typeof node.value === "number" && /^\d{5,}$/.test(node.raw))
    report(node, "Separe milhares com _.");
}
function clientVisitor(file, report, context) {
  const bindings = new Map();
  let client = false;
  return {
    ...objectStyle(report),
    Program(program) {
      client = program.body[0]?.directive === "use client";
      checkImports(program, report, context);
      for (const node of program.body) {
        if (node.type !== "ImportDeclaration") continue;
        for (const spec of node.specifiers)
          if (spec.imported) bindings.set(spec.local.name, spec.imported.name);
      }
    },
    CallExpression(node) {
      inspectCall(node, { file, client, bindings }, report);
    },
    ThrowStatement(node) {
      checkThrow(node, report);
    },
    MemberExpression(node) {
      checkMember(node, report);
    },
    TSQualifiedName(node) {
      if (node.left.name === "React")
        report(node, "Importe tipos nomeados de React.");
    },
    ImportDeclaration(node) {
      importPolicy(file, node, report);
    },
    ExportDefaultDeclaration(node) {
      if (!file.includes("/src/app/"))
        report(node, "Reserve export default para o App Router.");
    },
    ExportAllDeclaration(node) {
      report(node, "Exporte os nomes explícitos.");
    },
    TSEnumDeclaration(node) {
      report(node, "Use união literal ou as const.");
    },
    JSXAttribute(node) {
      checkJsx(node, report, client);
    },
    JSXSpreadAttribute(node) {
      if (node.argument.type === "ObjectExpression")
        report(node, "Declare props explícitas.");
    },
    FunctionDeclaration(node) {
      checkFunction(node, file, report);
    },
    VariableDeclarator(node) {
      checkVariable(node, report);
    },
    Literal(node) {
      checkLiteral(node, report);
    },
  };
}
export const conventions = {
  meta: { type: "suggestion", fixable: "code", schema: [] },
  create(context) {
    const file = path.resolve(context.filename).replaceAll("\\", "/");
    function report(node, message, fix) {
      context.report({ node, message, fix });
    }
    return clientVisitor(file, report, context);
  },
};
