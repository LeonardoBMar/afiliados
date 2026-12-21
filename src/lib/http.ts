import type { ZodType } from "zod";
type Options = { signal?: AbortSignal; body?: unknown; keepalive?: boolean };
export class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

/**
 * Faz GET ou, com corpo, POST em JSON sem cache. O prazo de dez segundos
 * também cobre a leitura do corpo. Respostas fora de 2xx geram HttpError.
 */
export async function sendRequest(
  url: string,
  { signal, body, keepalive }: Options = {},
) {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch(url, {
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    ...(keepalive && { keepalive }),
    ...(body !== undefined && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok) throw new HttpError(response.status);
  return response;
}

/** Entrega JSON sem validação para quem precisa conferir a tentativa ou a consulta. */
export async function readJson(
  url: string,
  options?: Options,
): Promise<unknown> {
  const response = await sendRequest(url, options);
  return response.json();
}

/** Se o schema rejeitar o JSON, lança um erro sem incluir os dados recebidos. */
export async function requestJson<T>(
  url: string,
  schema: ZodType<T>,
  options?: Options,
): Promise<T> {
  const result = schema.safeParse(await readJson(url, options));
  if (!result.success) throw new Error("Resposta inválida.");
  return result.data;
}
