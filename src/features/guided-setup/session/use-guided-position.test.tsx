// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef, type ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { GuidedPosition } from "./guided-session";
import { useGuidedPosition } from "./use-guided-position";

let scrollX = 0;
let scrollY = 0;
let innerHeight = 800;

function setScroll(x: number, y: number) {
  scrollX = x;
  scrollY = y;
}

function setViewportHeight(height: number) {
  innerHeight = height;
}

function rect(top: number, bottom: number) {
  return new DOMRect(0, top, 200, bottom - top);
}

function Harness({
  restoration,
  save,
  mounted = true,
  outside,
  children,
}: {
  restoration?: { position?: GuidedPosition };
  save: (position: GuidedPosition) => void;
  mounted?: boolean;
  outside?: ReactNode;
  children?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useGuidedPosition(panel, restoration, save);
  return (
    <>
      {outside}
      {mounted && <div ref={panel}>{children}</div>}
    </>
  );
}

beforeEach(() => {
  scrollX = 0;
  scrollY = 0;
  innerHeight = 800;
  window.history.replaceState(null, "", "/modo-guiado");
  Object.defineProperty(window, "scrollX", {
    configurable: true,
    get: () => scrollX,
  });
  Object.defineProperty(window, "scrollY", {
    configurable: true,
    get: () => scrollY,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    get: () => innerHeight,
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("captura controle por data-guided-focus, link por href e prioriza data-guided-focus", () => {
  const save = vi.fn();
  setScroll(12, 340);
  render(
    <Harness
      save={save}
      outside={
        <footer>
          <a href="/privacidade" onClick={(event) => event.preventDefault()}>
            Privacidade
          </a>
        </footer>
      }
    >
      <button type="button" data-guided-focus="saida-cpu">
        Ir para Loja A
      </button>
      <a
        href="/fonte"
        data-guided-focus="fonte-avaliacao"
        onClick={(event) => event.preventDefault()}
      >
        Fonte da avaliação
      </a>
      <a
        href="/fallback-href"
        data-guided-focus=""
        onClick={(event) => event.preventDefault()}
      >
        Link com marcador vazio
      </a>
      <a href="" onClick={(event) => event.preventDefault()}>
        Link com href vazio
      </a>
    </Harness>,
  );

  screen.getByRole("button", { name: "Ir para Loja A" }).click();
  screen.getByRole("link", { name: "Privacidade" }).click();
  screen.getByRole("link", { name: "Fonte da avaliação" }).click();
  screen.getByRole("link", { name: "Link com marcador vazio" }).click();
  screen.getByText("Link com href vazio").click();

  expect(save.mock.calls).toEqual([
    [{ focus: "control:saida-cpu", x: 12, y: 340 }],
    [{ focus: "link:/privacidade", x: 12, y: 340 }],
    [{ focus: "control:fonte-avaliacao", x: 12, y: 340 }],
    [{ focus: "link:/fallback-href", x: 12, y: 340 }],
    [{ focus: undefined, x: 12, y: 340 }],
  ]);
});

test("captura click e auxclick em elementos filhos na fase de captura e ignora elementos sem identificação", () => {
  const save = vi.fn();
  setScroll(5, 180);
  render(
    <Harness save={save}>
      <button type="button" data-guided-focus="ofertas">
        <span onClick={(event) => event.stopPropagation()}>Ver ofertas</span>
      </button>
      <a href="/como-funciona">
        <span>Como funciona</span>
      </a>
      <button type="button">Sem marcador</button>
      <div>Texto comum</div>
    </Harness>,
  );

  screen.getByText("Ver ofertas").click();
  screen
    .getByText("Como funciona")
    .dispatchEvent(new MouseEvent("auxclick", { bubbles: true }));
  screen.getByRole("button", { name: "Sem marcador" }).click();
  screen
    .getByRole("button", { name: "Sem marcador" })
    .dispatchEvent(new MouseEvent("auxclick", { bubbles: true }));
  screen.getByText("Texto comum").click();
  document.dispatchEvent(new MouseEvent("click"));

  expect(save.mock.calls).toEqual([
    [{ focus: "control:ofertas", x: 5, y: 180 }],
    [{ focus: "link:/como-funciona", x: 5, y: 180 }],
  ]);
});

test("captura o foco ativo e as coordenadas durante pagehide", () => {
  const save = vi.fn();
  render(
    <Harness save={save}>
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
      <button type="button">Comum</button>
    </Harness>,
  );

  const tracked = screen.getByRole("button", { name: "Ver ofertas" });
  const plain = screen.getByRole("button", { name: "Comum" });

  tracked.focus();
  setScroll(40, 210);
  window.dispatchEvent(new PageTransitionEvent("pagehide"));

  plain.focus();
  setScroll(0, 90);
  window.dispatchEvent(new PageTransitionEvent("pagehide"));

  expect(save.mock.calls).toEqual([
    [{ focus: "control:ofertas", x: 40, y: 210 }],
    [{ focus: undefined, x: 0, y: 90 }],
  ]);
});

test("captura no blur e restaura ao voltar por focus apenas quando havia elemento identificado", () => {
  const save = vi.fn();
  render(
    <Harness save={save}>
      <button type="button" data-guided-focus="saida-cpu">
        Ir para Loja A
      </button>
      <button type="button">Outro botão</button>
    </Harness>,
  );

  const tracked = screen.getByRole("button", { name: "Ir para Loja A" });
  const other = screen.getByRole("button", { name: "Outro botão" });
  vi.spyOn(tracked, "getBoundingClientRect").mockReturnValue(rect(120, 160));
  const scrollIntoView = vi.fn();
  tracked.scrollIntoView = scrollIntoView;

  tracked.focus();
  setScroll(15, 500);
  window.dispatchEvent(new Event("blur"));
  expect(save).toHaveBeenCalledWith({
    focus: "control:saida-cpu",
    x: 15,
    y: 500,
  });

  other.focus();
  setScroll(0, 0);
  window.dispatchEvent(new Event("focus"));
  expect(document.activeElement).toBe(tracked);
  expect(window.scrollTo).toHaveBeenCalledWith(15, 500);
  expect(scrollIntoView).not.toHaveBeenCalled();

  vi.mocked(window.scrollTo).mockClear();
  other.focus();
  window.dispatchEvent(new Event("focus"));
  expect(document.activeElement).toBe(other);
  expect(window.scrollTo).not.toHaveBeenCalled();

  save.mockClear();
  setScroll(10, 75);
  window.dispatchEvent(new Event("blur"));
  expect(save).toHaveBeenCalledWith({ focus: undefined, x: 10, y: 75 });

  setScroll(0, 0);
  window.dispatchEvent(new Event("focus"));
  expect(document.activeElement).toBe(other);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("ignora click, auxclick, scroll, blur e focus após alteração de pathname", () => {
  const save = vi.fn();
  const raf = vi.fn(() => 1);
  vi.stubGlobal("requestAnimationFrame", raf);

  render(
    <Harness save={save}>
      <button type="button" data-guided-focus="saida-cpu">
        Ir para Loja A
      </button>
      <a href="/como-funciona">Como funciona</a>
      <button type="button">Neutro</button>
    </Harness>,
  );

  const tracked = screen.getByRole("button", { name: "Ir para Loja A" });
  const neutral = screen.getByRole("button", { name: "Neutro" });
  tracked.focus();
  setScroll(0, 300);
  window.dispatchEvent(new Event("blur"));
  save.mockClear();

  window.history.pushState(null, "", "/como-funciona");
  tracked.click();
  screen
    .getByRole("link", { name: "Como funciona" })
    .dispatchEvent(new MouseEvent("auxclick", { bubbles: true }));
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("blur"));
  neutral.focus();
  setScroll(0, 0);
  window.dispatchEvent(new Event("focus"));

  expect(save).not.toHaveBeenCalled();
  expect(raf).not.toHaveBeenCalled();
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(neutral);

  // O retorno por focus no outro pathname já descartou a posição pendente.
  window.history.replaceState(null, "", "/modo-guiado");
  window.dispatchEvent(new Event("focus"));
  expect(document.activeElement).toBe(neutral);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("preserva captura em pagehide e em frame de scroll já agendado após alteração de pathname", () => {
  const save = vi.fn();
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 1;
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      const id = nextFrame++;
      frames.set(id, callback);
      return id;
    }),
  );

  render(
    <Harness save={save}>
      <button type="button" data-guided-focus="saida-cpu">
        Ir para Loja A
      </button>
    </Harness>,
  );

  const tracked = screen.getByRole("button", { name: "Ir para Loja A" });
  tracked.focus();
  setScroll(12, 320);
  window.dispatchEvent(new Event("scroll"));
  expect(frames.size).toBe(1);

  window.history.pushState(null, "", "/como-funciona");
  setScroll(24, 480);
  window.dispatchEvent(new PageTransitionEvent("pagehide"));
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith({
    focus: "control:saida-cpu",
    x: 24,
    y: 480,
  });

  setScroll(30, 510);
  const scheduled = frames.get(1);
  if (!scheduled) throw new Error("Frame agendado ausente");
  scheduled(16);
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith({
    focus: "control:saida-cpu",
    x: 30,
    y: 510,
  });
});

test("agrupa scroll com requestAnimationFrame, cancela frame pendente e remove listeners ao desmontar", () => {
  const save = vi.fn();
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 1;
  const raf = vi.fn((callback: FrameRequestCallback) => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  });
  const caf = vi.fn((id: number) => {
    frames.delete(id);
  });
  vi.stubGlobal("requestAnimationFrame", raf);
  vi.stubGlobal("cancelAnimationFrame", caf);

  render(
    <button type="button" data-guided-focus="persistente">
      Controle persistente
    </button>,
  );
  const view = render(
    <Harness save={save}>
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );

  const persisted = screen.getByRole("button", {
    name: "Controle persistente",
  });
  const button = screen.getByRole("button", { name: "Ver ofertas" });
  persisted.click();
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith({
    focus: "control:persistente",
    x: 0,
    y: 0,
  });
  save.mockClear();

  button.focus();

  setScroll(0, 100);
  window.dispatchEvent(new Event("scroll"));
  setScroll(20, 260);
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("scroll"));

  expect(raf).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();

  const first = frames.get(1);
  if (!first) throw new Error("Frame esperado ausente");
  first(16);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith({
    focus: "control:ofertas",
    x: 20,
    y: 260,
  });

  setScroll(20, 400);
  window.dispatchEvent(new Event("scroll"));
  expect(raf).toHaveBeenCalledTimes(2);

  view.unmount();
  expect(caf).toHaveBeenCalledWith(2);
  expect(persisted.isConnected).toBe(true);

  save.mockClear();
  persisted.focus();
  persisted.click();
  persisted.dispatchEvent(new MouseEvent("auxclick", { bubbles: true }));
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new PageTransitionEvent("pagehide"));
  window.dispatchEvent(new Event("blur"));
  window.dispatchEvent(new Event("focus"));
  expect(save).not.toHaveBeenCalled();
  expect(raf).toHaveBeenCalledTimes(2);
});

test("prioriza data-guided-change dentro do painel sem abrir details nem rolar", () => {
  const save = vi.fn();
  const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");

  render(
    <Harness
      save={save}
      restoration={{
        position: { focus: "control:fonte-avaliacao", x: 10, y: 300 },
      }}
    >
      <h2 tabIndex={-1} data-guided-focus="resultado">
        Configuração recomendada
      </h2>
      <h3 tabIndex={-1} data-guided-change="">
        As condições mudaram
      </h3>
      <details data-testid="evidencia">
        <summary>Critérios</summary>
        <a href="/fonte" data-guided-focus="fonte-avaliacao">
          Fonte da avaliação
        </a>
      </details>
    </Harness>,
  );

  const changed = screen.getByRole("heading", { name: "As condições mudaram" });
  const details = screen.getByTestId<HTMLDetailsElement>("evidencia");
  expect(document.activeElement).toBe(changed);
  expect(focusSpy.mock.calls).toEqual([[]]);
  expect(details.open).toBe(false);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("ignora data-guided-change fora do painel e restaura o controle original", () => {
  const save = vi.fn();
  render(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ofertas", x: 0, y: 0 } }}
      outside={
        <h2 tabIndex={-1} data-guided-change="">
          Aviso externo
        </h2>
      }
    >
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );

  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Ver ofertas" }),
  );
});

test("abre details fechado, foca o controle com preventScroll e restaura X e Y antes de verificar visibilidade", () => {
  const save = vi.fn();
  const events: string[] = [];
  const originalFocus = HTMLElement.prototype.focus;

  vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (
    this: HTMLElement,
    options?: FocusOptions,
  ) {
    if (this.getAttribute("data-guided-focus") === "fonte-avaliacao") {
      const details = this.closest("details");
      events.push(
        `focus:${String(details?.open)}:${String(options?.preventScroll)}`,
      );
    }
    originalFocus.call(this, options);
  });
  vi.mocked(window.scrollTo).mockImplementation((x, y) => {
    events.push(`scrollTo:${String(x)},${String(y)}`);
  });

  render(
    <Harness
      save={save}
      restoration={{
        position: { focus: "control:fonte-avaliacao", x: 24, y: 420 },
      }}
    >
      <details data-testid="evidencia">
        <summary>Ver critérios e fontes</summary>
        <a
          href="/fonte"
          data-guided-focus="fonte-avaliacao"
          ref={(node) => {
            if (!node) return;
            vi.spyOn(node, "getBoundingClientRect").mockImplementation(() => {
              events.push("measure");
              return rect(120, 160);
            });
            node.scrollIntoView = vi.fn(() => {
              events.push("scrollIntoView");
            });
          }}
        >
          Fonte da avaliação
        </a>
      </details>
    </Harness>,
  );

  const link = screen.getByRole("link", { name: "Fonte da avaliação" });
  const details = screen.getByTestId<HTMLDetailsElement>("evidencia");
  expect(details.open).toBe(true);
  expect(document.activeElement).toBe(link);
  expect(events).toEqual(["focus:true:true", "scrollTo:24,420", "measure"]);
});

test("restaura foco em link fora do painel identificado por href", () => {
  const save = vi.fn();
  const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");

  render(
    <Harness
      save={save}
      restoration={{
        position: { focus: "link:/privacidade", x: 0, y: 600 },
      }}
      outside={
        <footer>
          <a href="/termos">Termos</a>
          <a href="/privacidade">Privacidade</a>
        </footer>
      }
    >
      <h2 tabIndex={-1} data-guided-focus="resultado">
        Configuração recomendada
      </h2>
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );

  const privacy = screen.getByRole("link", { name: "Privacidade" });
  expect(document.activeElement).toBe(privacy);
  expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  expect(window.scrollTo).toHaveBeenCalledWith(0, 600);
});

test.each([
  {
    reason: "o controle original não existe",
    position: { focus: "control:inexistente", x: 10, y: 200 },
  },
  {
    reason: "não há foco salvo",
    position: { x: 0, y: 150 },
  },
])("faz fallback para o título quando $reason", ({ position }) => {
  const save = vi.fn();
  const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");
  render(
    <Harness save={save} restoration={{ position }}>
      <h2 tabIndex={-1} data-guided-focus="resultado">
        Configuração recomendada
      </h2>
    </Harness>,
  );

  const heading = screen.getByRole("heading", {
    name: "Configuração recomendada",
  });
  expect(document.activeElement).toBe(heading);
  expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  expect(window.scrollTo).toHaveBeenCalledWith(position.x, position.y);
});

test("preserva restauração de coordenadas sem erro quando origem e título estão ausentes", () => {
  const save = vi.fn();
  const view = render(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ausente", x: 10, y: 200 } }}
    >
      <p>Painel sem título</p>
    </Harness>,
  );

  expect(window.scrollTo).toHaveBeenCalledWith(10, 200);

  vi.mocked(window.scrollTo).mockClear();
  view.rerender(
    <Harness save={save} restoration={{}}>
      <p>Painel sem título</p>
    </Harness>,
  );
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("só chama scrollTo quando X ou Y diferem das coordenadas atuais", () => {
  const save = vi.fn();
  setScroll(30, 250);
  const view = render(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ofertas", x: 30, y: 250 } }}
    >
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );

  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Ver ofertas" }),
  );
  expect(window.scrollTo).not.toHaveBeenCalled();

  view.rerender(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ofertas", x: 45, y: 250 } }}
    >
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );
  expect(window.scrollTo).toHaveBeenCalledWith(45, 250);

  vi.mocked(window.scrollTo).mockClear();
  view.rerender(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ofertas", x: 30, y: 310 } }}
    >
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );
  expect(window.scrollTo).toHaveBeenCalledWith(30, 310);
});

test.each([
  {
    name: "centraliza quando encoberto pelo cabeçalho",
    headerBottom: 80,
    targetRect: rect(79, 120),
    viewportHeight: 700,
    expectedCenter: true,
  },
  {
    name: "centraliza quando abaixo da área visível após mudança de largura",
    headerBottom: 80,
    targetRect: rect(660, 701),
    viewportHeight: 700,
    expectedCenter: true,
  },
  {
    name: "não centraliza quando completamente visível nos limites com cabeçalho",
    headerBottom: 80,
    targetRect: rect(80, 700),
    viewportHeight: 700,
    expectedCenter: false,
  },
  {
    name: "centraliza quando acima da viewport sem cabeçalho",
    headerBottom: undefined,
    targetRect: rect(-1, 40),
    viewportHeight: 700,
    expectedCenter: true,
  },
  {
    name: "não centraliza quando visível no topo sem cabeçalho",
    headerBottom: undefined,
    targetRect: rect(0, 40),
    viewportHeight: 700,
    expectedCenter: false,
  },
])("$name", ({ headerBottom, targetRect, viewportHeight, expectedCenter }) => {
  const save = vi.fn();
  const scrollIntoView = vi.fn();
  const order: string[] = [];
  setViewportHeight(viewportHeight);
  vi.mocked(window.scrollTo).mockImplementation(() => {
    order.push("scrollTo");
  });
  scrollIntoView.mockImplementation(() => {
    order.push("scrollIntoView");
  });

  render(
    <Harness
      save={save}
      restoration={{ position: { focus: "control:ofertas", x: 0, y: 400 } }}
      outside={
        headerBottom !== undefined ? (
          <header
            ref={(node) => {
              if (!node) return;
              vi.spyOn(node, "getBoundingClientRect").mockReturnValue(
                rect(0, headerBottom),
              );
            }}
          >
            Cabeçalho
          </header>
        ) : undefined
      }
    >
      <button
        type="button"
        data-guided-focus="ofertas"
        ref={(node) => {
          if (!node) return;
          vi.spyOn(node, "getBoundingClientRect").mockReturnValue(targetRect);
          node.scrollIntoView = scrollIntoView;
        }}
      >
        Ver ofertas
      </button>
    </Harness>,
  );

  expect(window.scrollTo).toHaveBeenCalledWith(0, 400);
  if (expectedCenter) {
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center" });
    expect(order).toEqual(["scrollTo", "scrollIntoView"]);
  } else {
    expect(scrollIntoView).not.toHaveBeenCalled();
  }
});

test("sem posição salva, foca o título com preventScroll e alinha a seção ao início", () => {
  const save = vi.fn();
  const sectionScroll = vi.fn();
  const focusSpy = vi.spyOn(HTMLElement.prototype, "focus");

  const view = render(
    <Harness save={save} restoration={{}}>
      <section
        ref={(node) => {
          if (node) node.scrollIntoView = sectionScroll;
        }}
      >
        <h2 tabIndex={-1} data-guided-focus="resultado">
          Configuração recomendada
        </h2>
      </section>
    </Harness>,
  );

  const heading = screen.getByRole("heading", {
    name: "Configuração recomendada",
  });
  expect(document.activeElement).toBe(heading);
  expect(focusSpy).toHaveBeenCalledWith({ preventScroll: true });
  expect(sectionScroll).toHaveBeenCalledWith({ block: "start" });
  expect(window.scrollTo).not.toHaveBeenCalled();

  sectionScroll.mockClear();
  view.rerender(
    <Harness save={save} restoration={{}}>
      <h2 tabIndex={-1} data-guided-focus="resultado">
        Título fora de seção
      </h2>
    </Harness>,
  );
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Título fora de seção" }),
  );
  expect(sectionScroll).not.toHaveBeenCalled();
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("aguarda remoção do atributo data-guided-restoring e desconecta o observer após restaurar", async () => {
  const save = vi.fn();
  const restoration = {
    position: { focus: "control:ofertas", x: 0, y: 240 },
  };
  const view = render(
    <Harness save={save} restoration={restoration}>
      <div data-guided-restoring="true">
        <button type="button" data-guided-focus="ofertas">
          Ver ofertas
        </button>
      </div>
    </Harness>,
  );

  const button = screen.getByRole("button", { name: "Ver ofertas" });
  expect(document.activeElement).not.toBe(button);
  expect(window.scrollTo).not.toHaveBeenCalled();

  await act(async () => {
    view.rerender(
      <Harness save={save} restoration={restoration}>
        <div data-guided-restoring="true">
          <button type="button" data-guided-focus="ofertas">
            Ver ofertas
          </button>
          <span>Ainda conferindo</span>
        </div>
      </Harness>,
    );
  });

  expect(document.activeElement).not.toBe(button);
  expect(window.scrollTo).not.toHaveBeenCalled();

  await act(async () => {
    view.rerender(
      <Harness save={save} restoration={restoration}>
        <div>
          <button type="button" data-guided-focus="ofertas">
            Ver ofertas
          </button>
        </div>
      </Harness>,
    );
  });

  expect(document.activeElement).toBe(button);
  expect(window.scrollTo).toHaveBeenCalledWith(0, 240);

  vi.mocked(window.scrollTo).mockClear();
  button.blur();
  await act(async () => {
    view.rerender(
      <Harness save={save} restoration={restoration}>
        <div data-extra="mutacao">
          <button type="button" data-guided-focus="ofertas">
            Ver ofertas
          </button>
          <span>Novo nó</span>
        </div>
      </Harness>,
    );
  });

  expect(document.activeElement).not.toBe(button);
  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("restaura após substituir o estado de carregamento com data-guided-restoring", async () => {
  const save = vi.fn();
  const restoration = {
    position: { focus: "control:ofertas", x: 0, y: 180 },
  };
  const view = render(
    <Harness save={save} restoration={restoration}>
      <div data-guided-restoring="true">
        <p>Conferindo as ofertas…</p>
      </div>
    </Harness>,
  );

  expect(window.scrollTo).not.toHaveBeenCalled();

  await act(async () => {
    view.rerender(
      <Harness save={save} restoration={restoration}>
        <section>
          <button type="button" data-guided-focus="ofertas">
            Ver ofertas
          </button>
        </section>
      </Harness>,
    );
  });

  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Ver ofertas" }),
  );
  expect(window.scrollTo).toHaveBeenCalledWith(0, 180);
});

test("não restaura se desmontar enquanto data-guided-restoring ainda está presente", async () => {
  const save = vi.fn();
  const restoration = {
    position: { focus: "control:ofertas", x: 0, y: 240 },
  };
  let observedNode: HTMLDivElement | null = null;
  const view = render(
    <Harness save={save} restoration={restoration}>
      <div
        data-guided-restoring="true"
        ref={(node) => {
          if (node) observedNode = node;
        }}
      >
        <button type="button" data-guided-focus="ofertas">
          Ver ofertas
        </button>
      </div>
    </Harness>,
  );

  expect(window.scrollTo).not.toHaveBeenCalled();
  view.unmount();

  await act(async () => {
    observedNode?.removeAttribute("data-guided-restoring");
  });

  expect(window.scrollTo).not.toHaveBeenCalled();
});

test("ignora restauração quando restoration é undefined ou painel não está montado", () => {
  const save = vi.fn();
  const view = render(
    <Harness save={save}>
      <button type="button" data-guided-focus="ofertas">
        Ver ofertas
      </button>
    </Harness>,
  );
  expect(window.scrollTo).not.toHaveBeenCalled();

  view.rerender(
    <Harness
      save={save}
      mounted={false}
      restoration={{ position: { focus: "control:ofertas", x: 0, y: 120 } }}
      outside={
        <button type="button" data-guided-focus="ofertas">
          Externo
        </button>
      }
    />,
  );
  const external = screen.getByRole("button", { name: "Externo" });
  external.focus();
  window.dispatchEvent(new Event("blur"));
  external.blur();
  window.dispatchEvent(new Event("focus"));
  expect(window.scrollTo).not.toHaveBeenCalled();
});
