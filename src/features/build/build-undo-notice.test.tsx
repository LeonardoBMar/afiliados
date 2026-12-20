// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BuildUndoNotice } from "./build-undo-notice";

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "performance"],
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function advanceTime(milliseconds: number) {
  act(() => vi.advanceTimersByTime(milliseconds));
}

it("anuncia a remoção e retira Desfazer depois de 10 segundos", () => {
  const onExpire = vi.fn();
  render(
    <BuildUndoNotice
      message="SSD removido da montagem"
      onUndo={vi.fn()}
      onExpire={onExpire}
    />,
  );

  expect(screen.getByRole("status").textContent).toBe(
    "SSD removido da montagem",
  );
  expect(screen.queryByRole("button", { name: "Ver montagem" })).toBeNull();
  advanceTime(9_999);
  expect(screen.getByRole("button", { name: "Desfazer" })).toBeTruthy();
  expect(onExpire).not.toHaveBeenCalled();
  advanceTime(1);
  expect(onExpire).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Desfazer" })).toBeNull();
});

it("pausa pelo foco ou ponteiro e retoma apenas o tempo restante", () => {
  const onExpire = vi.fn();
  render(
    <>
      <button type="button">Fora do aviso</button>
      <BuildUndoNotice
        message="Memória adicionada à montagem"
        onUndo={vi.fn()}
        onExpire={onExpire}
        onView={vi.fn()}
      />
    </>,
  );
  const undo = screen.getByRole("button", { name: "Desfazer" });
  const view = screen.getByRole("button", { name: "Ver montagem" });
  const outside = screen.getByRole("button", { name: "Fora do aviso" });

  advanceTime(7_000);
  act(() => undo.focus());
  act(() => view.focus());
  advanceTime(15_000);
  expect(onExpire).not.toHaveBeenCalled();

  fireEvent.pointerOver(view);
  act(() => outside.focus());
  advanceTime(15_000);
  expect(onExpire).not.toHaveBeenCalled();

  fireEvent.pointerOut(view, { relatedTarget: outside });
  advanceTime(2_999);
  expect(onExpire).not.toHaveBeenCalled();
  advanceTime(1);
  expect(onExpire).toHaveBeenCalledOnce();
});

it("envia a origem ao abrir a montagem e cancela a expiração ao desfazer", () => {
  const onUndo = vi.fn();
  const onView = vi.fn();
  const onExpire = vi.fn();
  render(
    <BuildUndoNotice
      message="Memória adicionada à montagem"
      onUndo={onUndo}
      onExpire={onExpire}
      onView={onView}
    />,
  );

  const view = screen.getByRole("button", { name: "Ver montagem" });
  fireEvent.click(view);
  expect(onView).toHaveBeenCalledExactlyOnceWith(view);

  fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
  expect(onUndo).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Desfazer" })).toBeNull();
  advanceTime(10_000);
  expect(onExpire).not.toHaveBeenCalled();
});

it("preserva o tempo restante ao mover o aviso entre a página e o painel", () => {
  const outside = document.createElement("div");
  const inside = document.createElement("div");
  const onExpire = vi.fn();
  const notice = (target: HTMLElement) => (
    <BuildUndoNotice
      target={target}
      message="Item removido"
      onUndo={vi.fn()}
      onExpire={onExpire}
    />
  );
  const { rerender } = render(notice(outside));
  advanceTime(6_000);
  fireEvent.pointerOver(outside.firstElementChild!);
  advanceTime(5_000);
  rerender(notice(inside));
  advanceTime(2_000);
  rerender(notice(outside));
  advanceTime(1_999);
  expect(onExpire).not.toHaveBeenCalled();
  advanceTime(1);
  expect(onExpire).toHaveBeenCalledOnce();
});
