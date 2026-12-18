import { expect, test as base } from "@playwright/test";

// Também intercepta a primeira navegação de uma nova aba.
export const test = base.extend({
  context: async ({ context, baseURL }, run) => {
    if (!baseURL) throw new Error("Origem da demonstração ausente.");
    const origin = new URL(baseURL).origin;
    let blocked = 0;
    await context.route(
      (url) => url.origin !== origin,
      async (route) => {
        blocked++;
        await route.abort();
      },
    );
    await run(context);
    expect(blocked, "Tentativas de acessar destinos externos").toBe(0);
  },
});
