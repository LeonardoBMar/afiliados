// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { GuidedForm } from "./guided-form";
import type { GuidedConsultationAction } from "../schemas";

const answers = {
  game: "valorant",
  priority: "qualidade",
  budgetCents: 450050,
} as const;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
});

test("só habilita o envio após hidratar e mantém as respostas iniciais", async () => {
  const user = userEvent.setup();
  const consult = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue({ status: "unavailable" });
  const form = <GuidedForm initialAnswers={answers} consultAction={consult} />;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(form);
  const submit = within(container).getByRole<HTMLButtonElement>("button", {
    name: "Encontrar meu PC",
  });
  expect(submit.disabled).toBe(true);
  await user.click(submit);
  expect(consult).not.toHaveBeenCalled();

  render(form, { container, hydrate: true });
  expect(submit.disabled).toBe(false);
  expect(consult).not.toHaveBeenCalled();
  await user.click(submit);
  expect(consult).toHaveBeenCalledTimes(1);
  expect(consult.mock.calls[0]?.[0].request).toEqual({
    ...answers,
    resolution: "1080p",
  });
});

test("limpar durante a primeira consulta devolve o foco à finalidade e ignora a resposta tardia", async () => {
  const user = userEvent.setup();
  const late = Promise.withResolvers<unknown>();
  const consult = vi
    .fn<GuidedConsultationAction>()
    .mockReturnValue(late.promise);
  render(
    <GuidedForm initialAnswers={answers} consultAction={consult}>
      Antes da consulta
    </GuidedForm>,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  expect(
    screen.getByRole("button", { name: "Procurando configuração…" }),
  ).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Limpar respostas" }));
  const purpose = screen.getByRole("radio", { name: "Jogar" });
  expect(document.activeElement).toBe(purpose);
  expect(consult.mock.calls[0]?.[1].aborted).toBe(true);
  expect(screen.queryByRole("button", { name: "Desfazer" })).toBeNull();
  expect(screen.getByRole("radio", { checked: true })).toBe(
    screen.getByRole("radio", { name: "Comparar" }),
  );
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("");
  expect(window.location.search).toBe("");

  await act(async () => late.resolve({ status: "unavailable" }));
  expect(screen.getByText("Antes da consulta")).toBeTruthy();
  expect(
    screen.queryByRole("heading", { name: "Configuração indisponível" }),
  ).toBeNull();
  expect(document.activeElement).toBe(purpose);
  expect(consult).toHaveBeenCalledTimes(1);
});

test("editar foca o jogo escolhido e descartar restaura os centavos e a prioridade sem consultar", async () => {
  const user = userEvent.setup();
  const consult = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue({ status: "unavailable" });
  render(<GuidedForm initialAnswers={answers} consultAction={consult} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await user.click(
    await screen.findByRole("button", { name: "Editar respostas" }),
  );
  expect(document.activeElement).toBe(
    screen.getByRole("radio", { name: "Valorant" }),
  );
  await user.click(screen.getByRole("radio", { name: "Mais FPS" }));
  await user.clear(screen.getByRole("textbox"));
  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  expect(
    screen.getByText("Informe quanto você pode gastar no PC."),
  ).toBeTruthy();
  expect(
    screen.getByText(/Esta consulta é para Valorant/).textContent,
  ).toContain("Melhor imagem");
  await user.click(
    screen.getByRole("button", { name: "Descartar alterações" }),
  );
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(
    screen.getByRole("radio", { name: "Melhor imagem", checked: true }),
  ).toBeTruthy();
  expect(
    screen.queryByText("Informe quanto você pode gastar no PC."),
  ).toBeNull();
  expect(screen.queryByText(/Esta consulta é para/)).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Consulta concluída" }),
  );
  expect(consult).toHaveBeenCalledTimes(1);
});

test("a atualização torna o resultado anterior inerte até a nova resposta e evita envios repetidos", async () => {
  const user = userEvent.setup();
  const update = Promise.withResolvers<unknown>();
  const consult = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValueOnce({ status: "unavailable" })
    .mockReturnValueOnce(update.promise);
  render(<GuidedForm initialAnswers={answers} consultAction={consult} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const previous = await screen.findByRole("heading", {
    name: "Configuração indisponível",
  });
  expect(previous.closest("[inert]")).toBeNull();
  await user.click(screen.getByRole("radio", { name: "Mais FPS" }));
  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  expect(previous.isConnected).toBe(true);
  expect(previous.closest("[inert]")).not.toBeNull();
  const pending = screen.getByRole("button", {
    name: "Procurando configuração…",
  });
  expect(pending.getAttribute("aria-disabled")).toBe("true");
  await user.click(pending);
  expect(consult).toHaveBeenCalledTimes(2);
  expect(consult.mock.calls[1]?.[0].request).toEqual({
    ...answers,
    priority: "fluidez",
    resolution: "1080p",
  });

  await act(async () =>
    update.resolve({
      status: "over-budget",
      minimumCents: 450051,
      missingCents: 1,
    }),
  );
  const current = screen.getByRole("heading", {
    name: "Orçamento insuficiente",
  });
  expect(current.closest("[inert]")).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Configuração indisponível" }),
  ).toBeNull();
  expect(document.activeElement).toBe(current);
});

test("mantém uma parada de tabulação por grupo e envia as opções escolhidas pelas setas", async () => {
  const user = userEvent.setup();
  const consult = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue({ status: "unavailable" });
  render(
    <GuidedForm
      initialAnswers={{ budgetCents: answers.budgetCents }}
      consultAction={consult}
    />,
  );
  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("radio", { name: "Jogar" }),
  );
  await user.keyboard("[Space]");
  const radios = screen.getAllByRole<HTMLInputElement>("radio");
  expect(radios.map((input) => input.tabIndex)).toEqual([
    0, -1, 0, -1, 0, -1, -1, -1, 0,
  ]);
  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("radio", { name: /CS2/ }),
  );
  await user.keyboard("{ArrowRight}");
  expect(document.activeElement).toBe(
    screen.getByRole("radio", { name: "Valorant", checked: true }),
  );
  const fluency = screen.getByRole("radio", {
    name: "Mais FPS",
    description: /movimentos mais suaves/,
  });
  fluency.focus();
  await user.keyboard("{ArrowRight}");
  expect(document.activeElement).toBe(
    screen.getByRole("radio", {
      name: "Melhor imagem",
      description: /detalhes visuais/,
      checked: true,
    }),
  );
  expect(radios.map((input) => input.tabIndex)).toEqual([
    0, -1, -1, 0, -1, 0, -1, -1, 0,
  ]);
  expect(consult).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração indisponível" });
  expect(consult.mock.calls[0]?.[0].request).toEqual({
    ...answers,
    resolution: "1080p",
  });
});
