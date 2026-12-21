import type { ZodType } from "zod";
type Options = { signal?: AbortSignal; body?: unknown; keepalive?: boolean };
export class HttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}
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
// Contratos que dependem da tentativa são conferidos no consumidor.
export async function readJson(
  url: string,
  options?: Options,
): Promise<unknown> {
  const response = await sendRequest(url, options);
  return response.json();
}
export async function requestJson<T>(
  url: string,
  schema: ZodType<T>,
  options?: Options,
): Promise<T> {
  const result = schema.safeParse(await readJson(url, options));
  if (!result.success) throw new Error("Resposta inválida.");
  return result.data;
}
