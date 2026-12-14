import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const client = {};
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
    server: { SITE_URL: siteUrl },
    client,
    runtimeEnv: {
      SITE_URL: variables.SITE_URL,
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
