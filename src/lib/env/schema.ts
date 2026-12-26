import { createEnv } from "@t3-oss/env-nextjs";
import { X509Certificate } from "node:crypto";
import { z } from "zod";

const client = {};
const role = z
  .string()
  .regex(/^[a-z_][a-z0-9_-]{0,62}$/)
  .refine(
    (name) =>
      ![
        "postgres",
        "anon",
        "authenticated",
        "service_role",
        "authenticator",
      ].includes(name) &&
      !name.startsWith("supabase_") &&
      !name.startsWith("pg_"),
  );
const databaseRoles = z
  .object({
    DATABASE_APP_ROLE: role,
    DATABASE_MIGRATION_ROLE: role,
  })
  .refine((roles) => roles.DATABASE_APP_ROLE !== roles.DATABASE_MIGRATION_ROLE);
const certificate = z
  .string()
  .trim()
  .refine((pem) => {
    if (
      !/^-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----$/.test(
        pem,
      )
    )
      return false;
    try {
      return new X509Certificate(pem).ca;
    } catch {
      return false;
    }
  }, "Certificado de autoridade inválido.");

// Chaves públicas que a Vercel injeta no build de projetos Next.js.
const vercelPublicKeys = new Set([
  "NEXT_PUBLIC_VERCEL_ENV",
  "NEXT_PUBLIC_VERCEL_TARGET_ENV",
  "NEXT_PUBLIC_VERCEL_URL",
  "NEXT_PUBLIC_VERCEL_BRANCH_URL",
  "NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL",
  "NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID",
  "NEXT_PUBLIC_VERCEL_PROJECT_ID",
  "NEXT_PUBLIC_VERCEL_GIT_PROVIDER",
  "NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG",
  "NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER",
  "NEXT_PUBLIC_VERCEL_GIT_REPO_ID",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_MESSAGE",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_AUTHOR_LOGIN",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_AUTHOR_NAME",
  "NEXT_PUBLIC_VERCEL_GIT_PREVIOUS_SHA",
  "NEXT_PUBLIC_VERCEL_GIT_PULL_REQUEST_ID",
]);
const originError =
  "Informe apenas a origem HTTP ou HTTPS, sem credenciais, caminho ou parâmetros.";
const siteUrl = z
  .string()
  .refine(
    (value) =>
      /^https?:\/\/[^/?#@\\\s\u0000-\u001f\u007f]+(?<!:)\/?$/i.test(value),
    {
      error: originError,
      abort: true,
    },
  )
  .pipe(z.url({ protocol: /^https?$/, error: originError }))
  .transform((value) => new URL(value).origin);

function isLocal(url: URL): boolean {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function databaseUser(url: URL): string | undefined {
  if (isLocal(url)) return url.username;
  if (
    url.search !== "?sslmode=verify-full" ||
    !["5432", "6543"].includes(url.port)
  )
    return;
  if (/^db\.[a-z0-9-]+\.supabase\.co$/.test(url.hostname)) return url.username;
  if (/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname)) {
    return /^([^.]+)\.[a-z0-9-]+$/.exec(url.username)?.[1];
  }
}

function databaseUrl(
  variables: NodeJS.ProcessEnv,
  target: "DATABASE_APP_ROLE" | "DATABASE_MIGRATION_ROLE",
) {
  const roles = databaseRoles.safeParse(variables);
  return z.string().refine((value) => {
    if (
      !roles.success ||
      !/^postgres(?:ql)?:\/\//.test(value) ||
      /[\s#]/.test(value)
    )
      return false;
    const url = URL.parse(value);
    return (
      url !== null &&
      databaseUser(url) === roles.data[target] &&
      hasValidComponents(url) &&
      url.port !== "0" &&
      /^(?:\?sslmode=(disable|verify-full))?$/.test(url.search)
    );
  }, "URL PostgreSQL inválida.");
}

function hasValidComponents(url: URL): boolean {
  try {
    const database = decodeURIComponent(url.pathname.slice(1));
    const password = decodeURIComponent(url.password);
    return (
      database.length > 0 &&
      !database.includes("/") &&
      password.length > 0 &&
      !database.includes("\0") &&
      !password.includes("\0")
    );
  } catch {
    // O driver usaria o texto bruto se o escape percentual fosse inválido.
    return false;
  }
}

export function databaseTls(url: URL, ca?: string) {
  if (isLocal(url) && url.search !== "?sslmode=verify-full") return false;
  return { rejectUnauthorized: true, ...(ca && { ca }) };
}

function migrationUrl(variables: NodeJS.ProcessEnv): URL | undefined {
  const application = databaseUrl(variables, "DATABASE_APP_ROLE")
    .optional()
    .safeParse(variables.DATABASE_URL);
  const migration = databaseUrl(variables, "DATABASE_MIGRATION_ROLE").safeParse(
    variables.MIGRATION_DATABASE_URL,
  );
  if (application.success && migration.success) return new URL(migration.data);
}

export function supabaseMigrationCredentials(variables: NodeJS.ProcessEnv) {
  const url = migrationUrl(variables);
  const ca = certificate.optional().safeParse(variables.DATABASE_CA_PEM);
  if (url && !isLocal(url) && url.port === "5432" && ca.success) {
    return {
      host: url.hostname,
      port: 5432,
      user: url.username,
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.slice(1)),
      ssl: databaseTls(url, ca.data),
    };
  }
  throw new Error("Configuração de migração do Supabase inválida.");
}

export function localMigrationUrl(variables: NodeJS.ProcessEnv): string {
  const url = migrationUrl(variables);
  if (url && isLocal(url)) return url.href;
  throw new Error(
    "Configure MIGRATION_DATABASE_URL para um banco local com papel próprio.",
  );
}

export function validateEnv(
  variables: NodeJS.ProcessEnv,
  options?: { isServer?: boolean },
) {
  for (const key of Object.keys(variables)) {
    if (
      key.startsWith("NEXT_PUBLIC_") &&
      !Object.hasOwn(client, key) &&
      !(variables.VERCEL === "1" && vercelPublicKeys.has(key))
    ) {
      throw new Error(`Variável pública não declarada no schema: ${key}`);
    }
  }

  return createEnv({
    isServer: options?.isServer,
    server: {
      SITE_URL: siteUrl,
      DATABASE_URL: databaseUrl(variables, "DATABASE_APP_ROLE").optional(),
      DATABASE_CA_PEM: certificate.optional(),
    },
    client,
    runtimeEnv: {
      SITE_URL: variables.SITE_URL,
      DATABASE_URL: variables.DATABASE_URL,
      DATABASE_CA_PEM: variables.DATABASE_CA_PEM,
    },
    emptyStringAsUndefined: true,
    onInvalidAccess(variable) {
      throw new Error(
        `Tentativa de acessar variável privada do servidor no cliente: ${variable}`,
      );
    },
    onValidationError(issues) {
      const details = issues.map(
        (issue) => `${issue.path?.join(".")}: ${issue.message}`,
      );
      throw new Error(`Variáveis ausentes ou inválidas: ${details.join("; ")}`);
    },
  });
}
