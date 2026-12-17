// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cycleFocusEdges, focusAndScroll, focusWithinViewport } from "./focus";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("focusAndScroll", () => {
  it("ignora elemento ausente sem lançar erro", () => {
    expect(() => focusAndScroll(null, "start")).not.toThrow();
    expect(() => focusAndScroll(undefined, "nearest")).not.toThrow();
  });

  it("foca sem rolagem nativa e rola o alvo até o bloco pedido", () => {
    const button = document.createElement("button");
    const section = document.createElement("section");
    section.append(button);
    document.body.append(section);

    const focus = vi.spyOn(button, "focus");
    const scrollSection = vi.fn();
    const scrollButton = vi.fn();
    section.scrollIntoView = scrollSection;
    button.scrollIntoView = scrollButton;
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue({
      top: 40,
      bottom: 80,
      left: 0,
      right: 100,
      width: 100,
      height: 40,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    });

    focusAndScroll(button, "start", section);

    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(scrollSection).toHaveBeenCalledExactlyOnceWith({ block: "start" });
    expect(scrollButton).not.toHaveBeenCalled();
  });

  it("ajusta a rolagem para nearest quando o elemento fica abaixo da viewport", () => {
    const heading = document.createElement("h2");
    heading.tabIndex = -1;
    document.body.append(heading);

    const scrollHeading = vi.fn();
    heading.scrollIntoView = scrollHeading;
    vi.spyOn(heading, "getBoundingClientRect").mockReturnValue({
      top: 700,
      bottom: window.innerHeight + 50,
      left: 0,
      right: 100,
      width: 100,
      height: 50,
      x: 0,
      y: 700,
      toJSON: () => ({}),
    });

    focusAndScroll(heading, "start");

    expect(scrollHeading.mock.calls).toEqual([
      [{ block: "start" }],
      [{ block: "nearest" }],
    ]);
  });
});

describe("focusWithinViewport", () => {
  it("não rola quando o elemento já está dentro da viewport útil", () => {
    const heading = document.createElement("h2");
    heading.tabIndex = -1;
    heading.style.scrollMarginTop = "80px";
    document.body.append(heading);

    const focus = vi.spyOn(heading, "focus");
    const scrollHeading = vi.fn();
    heading.scrollIntoView = scrollHeading;
    vi.spyOn(heading, "getBoundingClientRect").mockReturnValue({
      top: 120,
      bottom: 160,
      left: 0,
      right: 100,
      width: 100,
      height: 40,
      x: 0,
      y: 120,
      toJSON: () => ({}),
    });

    focusWithinViewport(heading);

    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(scrollHeading).not.toHaveBeenCalled();
  });

  it("rola para start quando o elemento fica encoberto pela margem superior", () => {
    const heading = document.createElement("h2");
    heading.tabIndex = -1;
    heading.style.scrollMarginTop = "80px";
    document.body.append(heading);

    const scrollHeading = vi.fn();
    heading.scrollIntoView = scrollHeading;
    vi.spyOn(heading, "getBoundingClientRect").mockReturnValue({
      top: 40,
      bottom: 90,
      left: 0,
      right: 100,
      width: 100,
      height: 50,
      x: 0,
      y: 40,
      toJSON: () => ({}),
    });

    focusWithinViewport(heading);

    expect(scrollHeading).toHaveBeenCalledExactlyOnceWith({ block: "start" });
  });
});

describe("cycleFocusEdges", () => {
  it("retorna ao primeiro elemento ao avançar com Tab a partir do último", () => {
    const first = document.createElement("button");
    const last = document.createElement("button");
    document.body.append(first, last);
    const focusFirst = vi.spyOn(first, "focus");
    const preventDefault = vi.fn();

    const handled = cycleFocusEdges(
      { key: "Tab", shiftKey: false, target: last, preventDefault },
      first,
      last,
    );

    expect(handled).toBe(true);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(focusFirst).toHaveBeenCalledTimes(1);
  });

  it("vai para o último elemento ao recuar com Shift+Tab a partir do primeiro", () => {
    const first = document.createElement("button");
    const last = document.createElement("button");
    document.body.append(first, last);
    const focusLast = vi.spyOn(last, "focus");
    const preventDefault = vi.fn();

    const handled = cycleFocusEdges(
      { key: "Tab", shiftKey: true, target: first, preventDefault },
      first,
      last,
    );

    expect(handled).toBe(true);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(focusLast).toHaveBeenCalledTimes(1);
  });

  it("ignora teclas diferentes de Tab, elementos intermediários ou extremos ausentes", () => {
    const first = document.createElement("button");
    const middle = document.createElement("button");
    const last = document.createElement("button");
    document.body.append(first, middle, last);
    const preventDefault = vi.fn();

    expect(
      cycleFocusEdges(
        { key: "Escape", shiftKey: false, target: last, preventDefault },
        first,
        last,
      ),
    ).toBe(false);
    expect(
      cycleFocusEdges(
        { key: "Tab", shiftKey: false, target: middle, preventDefault },
        first,
        last,
      ),
    ).toBe(false);
    expect(
      cycleFocusEdges(
        { key: "Tab", shiftKey: false, target: last, preventDefault },
        first,
        null,
      ),
    ).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
