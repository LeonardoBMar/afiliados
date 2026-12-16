// @vitest-environment jsdom
import {
  act,
  renderHook,
  waitFor,
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../mocks/recommendations";
import { toGuidedConsultationResult } from "./consultation-result";
import { useGuidedConsultation } from "./use-guided-consultation";
import { GuidedForm } from "./guided-form";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function compare() {
  const user = userEvent.setup();
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  } as const;
  const result = toGuidedConsultationResult(
    await createMockQuery("available")(request),
    crypto.randomUUID(),
  );
  if (result.status !== "recommended") throw new Error("Torre ausente");
  const fetchDemo = vi.fn().mockResolvedValueOnce(Response.json(result));
  vi.stubGlobal("fetch", fetchDemo);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  render(
    <GuidedForm
      initialAnswers={request}
      demo={{ scope: crypto.randomUUID(), scenario: "available" }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await user.click(
    await screen.findByRole("button", { name: "Ver ofertas das peças" }),
  );
  const ssd = within(screen.getByRole("article", { name: /SSD NVMe/ }));
  const exit = ssd.getByRole<HTMLButtonElement>("button", {
    name: /Ir para Loja A/,
  });
  const approval = {
    status: "approved",
    affiliate: false,
    destination: "/modo-guiado/saida",
    result,
  };
  return { user, fetchDemo, open, exit, approval };
}

test("uma nova aba bloqueada permite reconferir sem anunciar sucesso", async () => {
  const { user, fetchDemo, exit, open, approval } = await compare();
  fetchDemo.mockResolvedValueOnce(Response.json(approval));
  await user.click(exit);
  expect(await screen.findByText(/Permita a abertura/)).toBeTruthy();
  expect(open).toHaveBeenCalledTimes(1);
  expect(exit.disabled).toBe(true);
  expect(screen.queryByText(/Saída simulada para/)).toBeNull();
  fetchDemo.mockResolvedValueOnce(
    Response.json({ ...approval, destination: "https://loja.example" }),
  );
  await user.click(screen.getByRole("button", { name: "Conferir novamente" }));
  expect(await screen.findByText(/preços anteriores/)).toBeTruthy();
  expect(open).toHaveBeenCalledTimes(1);
});

test("recusa uma aprovação incoerente mesmo quando outra peça compensa o aumento", async () => {
  const { user, fetchDemo, exit, open, approval } = await compare();
  for (const part of approval.result.configuration.items) {
    const delta = part.id === "cpu" ? 1000 : part.id === "memory" ? -1000 : 0;
    part.offers[0].pixCents += delta;
    part.subtotalCents += delta;
  }
  fetchDemo.mockResolvedValueOnce(Response.json(approval));
  await user.click(exit);
  expect(open).not.toHaveBeenCalled();
  expect(await screen.findByText(/preços anteriores/)).toBeTruthy();
});

test("uma falha posterior preserva a saída efetiva da mesma tentativa", async () => {
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  } as const;
  const result = toGuidedConsultationResult(
    await createMockQuery("available")(request),
  );
  const { result: hook } = renderHook(() =>
    useGuidedConsultation({
      consultAction: async () => result,
      onNavigate: () => {},
    }),
  );
  act(() => hook.current.confirm(request));
  await waitFor(() => expect(hook.current.outcome).toBeDefined());
  const id = hook.current.outcome?.attemptId;
  if (!id) throw new Error("Tentativa ausente");
  act(() => hook.current.applyReconfirmation(id, result, { status: "opened" }));
  act(() =>
    hook.current.applyReconfirmation(id, result, {
      status: "failed",
      reason: "reconfirmation",
    }),
  );
  expect(hook.current.outcome).toMatchObject({
    attemptId: id,
    hasOpened: true,
    lastExit: { status: "failed", reason: "reconfirmation" },
  });
});

test("usa a identidade da configuração quando a reconferência atualiza o nome editorial", async () => {
  const { user, fetchDemo, exit, open, approval } = await compare();
  const result = {
    ...approval.result,
    configuration: {
      ...approval.result.configuration,
      name: "Nome editorial atualizado",
    },
  };
  fetchDemo.mockResolvedValueOnce(Response.json({ ...approval, result }));
  await user.click(exit);
  expect(await screen.findByText(/Permita a abertura/)).toBeTruthy();
  expect(open).toHaveBeenCalledTimes(1);
});
