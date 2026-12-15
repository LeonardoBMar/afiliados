// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../mocks/recommendations";
import { toGuidedConsultationResult } from "./consultation-result";
import { GuidedForm } from "./guided-form";
import type { GuidedConsultationAction } from "./schemas";
import { readGuidedAnswers } from "../recommendations/url-answers";

const answers = {
  game: "cs2",
  priority: "fluidez",
  budgetCents: 450050,
} as const;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

test("recarrega a mesma tentativa quando só as respostas confirmadas aparecem na URL", async () => {
  const user = userEvent.setup();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  const view = render(
    <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
  );

  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(window.location.search).toBe(
    "?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
  );

  view.unmount();
  render(
    <GuidedForm
      initialAnswers={readGuidedAnswers(
        new URLSearchParams(window.location.search),
      )}
      consultAction={consultAction}
    />,
  );
  await screen.findByRole("heading", { name: "Configuração recomendada" });

  expect(consultAction.mock.calls).toHaveLength(2);
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test("descarta alterações e desfaz a limpeza sem confirmar outra tentativa", async () => {
  const user = userEvent.setup();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  render(<GuidedForm initialAnswers={answers} consultAction={consultAction} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });

  await user.click(screen.getByRole("radio", { name: "Valorant" }));
  expect(screen.getByText(/Esta recomendação é para CS2/)).toBeTruthy();
  expect(
    screen.getByText(/Esta recomendação é para CS2/).textContent,
  ).toContain("4.500,50");
  await user.click(
    screen.getByRole("button", { name: "Descartar alterações" }),
  );
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: /CS2/ }).checked,
  ).toBe(true);
  expect(screen.queryByText(/Esta recomendação é para CS2/)).toBeNull();

  await user.click(screen.getByRole("button", { name: "Limpar respostas" }));
  expect(window.location.search).toBe("");
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("");
  expect(
    screen.queryByRole("heading", { name: "Configuração recomendada" }),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: "Desfazer" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test("recarregar antes do limite não renova as 24 horas da tentativa", async () => {
  const user = userEvent.setup();
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  const open = () =>
    render(
      <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
    );
  const first = open();
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  first.unmount();

  now += 86_399_999;
  const recovered = open();
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  recovered.unmount();

  now++;
  open();
  expect(await screen.findByText(/Sua consulta anterior expirou/)).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(consultAction.mock.calls).toHaveLength(2);
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test.each(["ausente", "bloqueado", "inválido"])(
  "usa a URL quando o armazenamento está %s",
  async (mode) => {
    const user = userEvent.setup();
    const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
      toGuidedConsultationResult(await createMockQuery()(request)),
    );
    if (mode === "bloqueado")
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Acesso negado", "SecurityError");
      });
    window.history.replaceState(null, "", "/modo-guiado");
    const first = render(
      <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    await screen.findByRole("heading", { name: "Configuração recomendada" });
    first.unmount();
    if (mode === "ausente") window.sessionStorage.clear();
    if (mode === "inválido")
      for (const key of Object.keys(window.sessionStorage))
        window.sessionStorage.setItem(key, "{");

    render(
      <GuidedForm
        initialAnswers={readGuidedAnswers(
          new URLSearchParams(window.location.search),
        )}
        consultAction={consultAction}
      />,
    );
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(
      "4.500,50",
    );
    expect(
      screen.queryByRole("heading", { name: "Configuração recomendada" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    await screen.findByRole("heading", { name: "Configuração recomendada" });
    expect(consultAction.mock.calls[1]?.[0].attemptId).not.toBe(
      consultAction.mock.calls[0]?.[0].attemptId,
    );
  },
);
