import { ESLint } from "eslint";
import { expect, it } from "vitest";

const eslint = new ESLint();

it.each(["jsx", "tsx", "mjs"])(
  "aplica os limites de tamanho em scripts .%s",
  async (extension) => {
    const config = await eslint.calculateConfigForFile(
      "scripts/example." + extension,
    );
    expect(config.rules["max-lines"]).toMatchObject([2, { max: 400 }]);
    expect(config.rules["max-lines-per-function"]).toMatchObject([
      2,
      { max: extension === "mjs" ? 60 : 80 },
    ]);
  },
  30000,
);
