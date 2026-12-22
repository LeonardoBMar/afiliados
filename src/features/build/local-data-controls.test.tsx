// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { savedDiskBuild } from "../../mocks/build";
import { buildKey } from "./storage";
import { LocalDataControls } from "./local-data-controls";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});
function button(name: string) {
  return screen.getByRole("button", { name });
}

it("informa quantos modelos podem ser recuperados e devolve o foco ao cancelar", () => {
  const saved = savedDiskBuild();
  localStorage.setItem(
    buildKey,
    JSON.stringify({ ...saved, items: [...saved.items, {}] }),
  );
  render(<LocalDataControls themeCookie="theme" />);
  fireEvent.click(button("Limpar montagem"));
  const notice = screen.getByText(/registro original/);
  expect(notice.textContent).toContain("1 modelo");
  expect(document.activeElement).toBe(notice);
  fireEvent.keyDown(notice, { key: "Escape" });
  expect(document.activeElement).toBe(button("Limpar montagem"));
  fireEvent.click(button("Limpar montagem"));
  fireEvent.click(button("Cancelar"));
  expect(document.activeElement).toBe(button("Limpar montagem"));
  expect(localStorage.getItem(buildKey)).not.toBeNull();
});
it("avisa quando o armazenamento está bloqueado", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("bloqueado");
  });
  render(<LocalDataControls themeCookie="theme" />);
  expect(screen.getByRole("status").textContent).toContain("permissões");
  expect(screen.queryByRole("button")).toBeNull();
});
it("preserva os dados e dá foco ao aviso se a remoção falhar", async () => {
  localStorage.setItem(buildKey, JSON.stringify(savedDiskBuild()));
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new DOMException("bloqueado");
  });
  render(<LocalDataControls themeCookie="theme" />);
  fireEvent.click(button("Limpar montagem"));
  fireEvent.click(button("Confirmar limpeza"));
  const alert = await screen.findByText(/permissões/);
  await waitFor(() => expect(document.activeElement).toBe(alert));
  expect(localStorage.getItem(buildKey)).not.toBeNull();
});
it("interrompe a confirmação se outra aba mudar a montagem", async () => {
  localStorage.setItem(buildKey, JSON.stringify(savedDiskBuild()));
  render(<LocalDataControls themeCookie="theme" />);
  fireEvent.click(button("Limpar montagem"));
  const edit = JSON.stringify({ ...savedDiskBuild(), editRevision: 2 });
  localStorage.setItem(buildKey, edit);
  fireEvent.click(button("Confirmar limpeza"));
  const alert = await screen.findByText(/mudaram em outra aba/);
  await waitFor(() => expect(document.activeElement).toBe(alert));
  expect(localStorage.getItem(buildKey)).toBe(edit);
});
