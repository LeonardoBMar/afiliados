import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const client = {};
const siteUrl = z.url({ protocol: /^https?$/, normalize: true }).pipe(
  z.string().refine((value) => value === `${new URL(value).origin}/`, {
    message:
      "Informe apenas a origem do site, sem credenciais, caminho ou parâmetros.",
  }),
);

export function validateEnv(variables: NodeJS.ProcessEnv) {
  for (const key of Object.keys(variables)) {
    if (key.startsWith("NEXT_PUBLIC_") && !Object.hasOwn(client, key)) {
      throw new Error(`Variável pública não declarada no schema: ${key}`);
    }
  }

  return createEnv({
    server: { SITE_URL: siteUrl },
    client,
    runtimeEnv: {
      SITE_URL: variables.SITE_URL,
    },
    emptyStringAsUndefined: true,
    onValidationError(issues) {
      const keys = issues.map((issue) => issue.path?.join("."));
      throw new Error(`Variáveis ausentes ou inválidas: ${keys.join(", ")}`);
    },
  });
}
