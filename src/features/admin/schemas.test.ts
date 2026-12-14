import { expect, it } from "vitest";
import { createAdminFixtures } from "../../mocks/admin";
import {
  attemptSchema,
  editSchema,
  editResultSchema,
  summarizeProfile,
} from "./schemas";

const profile = { game: "cs2", priority: "fluidez", resolution: "1080p" };

it("conta uma saída por tentativa, mesmo com recargas e cliques repetidos", () => {
  const { attempts } = createAdminFixtures();
  const summary = summarizeProfile(profile, [
    ...attempts,
    ...attempts,
    { ...attempts[0], exited: false },
  ]);
  expect(summary).toEqual({
    total: 10,
    recommended: 6,
    overBudget: 3,
    unavailable: 1,
    exits: 2,
    coverage: 0.6,
    exitRate: 2 / 6,
  });
  expect(
    summarizeProfile({ ...profile, game: "valorant" }, attempts),
  ).toMatchObject({ total: 0, coverage: null, exitRate: null });
});
it("separa prioridades do mesmo jogo e impede a troca de perfil da tentativa", () => {
  const first = { ...profile, id: "a", result: "recommended", exited: true };
  const other = { ...first, id: "b", priority: "qualidade", exited: false };
  expect(summarizeProfile(profile, [first, other])).toMatchObject({
    total: 1,
    exits: 1,
  });
  expect(() =>
    summarizeProfile(profile, [first, { ...other, id: first.id }]),
  ).toThrow("divergentes");
});
it("rejeita saída sem recomendação e resultados contraditórios", () => {
  const record = { ...profile, id: "a", result: "unavailable", exited: true };
  expect(attemptSchema.safeParse(record).success).toBe(false);
  expect(() =>
    summarizeProfile(profile, [
      { ...record, exited: false },
      { ...record, result: "recommended" },
    ]),
  ).toThrow("divergentes");
});
it("exige revisão na edição e autoria do servidor no registro de confirmação", () => {
  const { confirmation, conflict } = createAdminFixtures();
  expect(confirmation).toMatchObject({
    status: "saved",
    event: { actorId: "admin-a", revision: 2 },
  });
  expect(conflict).toEqual({ status: "conflict", currentRevision: 2 });
  const input = { resource: "offer", id: "oferta-cpu" };
  expect(editSchema.safeParse(input).success).toBe(false);
  expect(
    editSchema.safeParse({ ...input, expectedRevision: 1, actorId: "admin-a" })
      .success,
  ).toBe(false);
  expect(
    editResultSchema.safeParse({ status: "saved", event: { revision: 2 } })
      .success,
  ).toBe(false);
});
