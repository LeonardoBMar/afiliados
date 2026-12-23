import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { cacheKey } from "./cached-check.mjs";

it("invalida regras locais sem mudar o arquivo verificado e separa as configurações", () => {
  const root = mkdtempSync(join(tmpdir(), "check-key-"));
  try {
    const write = (file, value) => writeFileSync(join(root, file), value);
    for (const dir of [
      "scripts",
      "node_modules/eslint-config-next",
      "node_modules/prettier-plugin-tailwindcss",
      "src/styles",
    ])
      mkdirSync(join(root, dir), { recursive: true });
    write("scripts/conventions.mjs", "before");
    write("src/styles/tokens.css", "before");
    write("node_modules/.package-lock.json", "plugin-v1");
    const lint = () => cacheKey("lint", root);
    const format = () => cacheKey("format:check", root);
    const eslint = lint();
    const prettier = format();
    write(
      "node_modules/eslint-config-next/package.json",
      '{"version":"2.0.0"}',
    );
    expect(lint()).not.toBe(eslint);
    expect(format()).toBe(prettier);
    write(
      "node_modules/prettier-plugin-tailwindcss/package.json",
      '{"version":"2.0.0"}',
    );
    expect(format()).not.toBe(prettier);
    const before = lint();
    const formatting = format();
    write("scripts/conventions.mjs", "after");
    expect(lint()).not.toBe(before);
    expect(format()).toBe(formatting);
    write(".prettierrc.json", "{}");
    expect(format()).not.toBe(formatting);
    for (const file of [
      "package-lock.json",
      "node_modules/.package-lock.json",
      "src/styles/tokens.css",
    ]) {
      const previous = [lint(), format()];
      write(file, "updated");
      expect(lint()).not.toBe(previous[0]);
      expect(format()).not.toBe(previous[1]);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
