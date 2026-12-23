import { ESLint } from "eslint";
import { expect, it } from "vitest";
import config from "../eslint.config.mjs";

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config });
it.each(["db", "tx", "database", "getDatabase()"])(
  "exige filtro nas mutações de %s",
  async (receiver) => {
    const [result] = await eslint.lintText(
      `
 ${receiver}.update(models).set(changes);
 ${receiver}.delete(models);
 ${receiver}.update(models).set(changes).where(filter).returning();
 ${receiver}.delete(models).where(filter);
 cache.delete(key);
 hash.update(data);
 `,
      { filePath: "src/features/catalog/dal.ts" },
    );
    expect(
      result.messages
        .filter((m) => m.ruleId?.startsWith("drizzle/"))
        .map((m) => [m.line, m.ruleId]),
    ).toEqual([
      [2, "drizzle/enforce-update-with-where"],
      [3, "drizzle/enforce-delete-with-where"],
    ]);
  },
);
