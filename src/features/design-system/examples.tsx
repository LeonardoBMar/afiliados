"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type ThemeId = "dark" | "light";

const themeOptions: Record<
  ThemeId,
  {
    name: string;
    ariaLabel: string;
    icon: ReactNode;
  }
> = {
  dark: {
    name: "Obsidian",
    ariaLabel: "Obsidian, tema escuro",
    icon: <path d="M20.7 13A9 9 0 0 1 11 3.3 9 9 0 1 0 20.7 13Z" />,
  },
  light: {
    name: "Alabaster",
    ariaLabel: "Alabaster, tema claro",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </>
    ),
  },
};

const themeIds: readonly ThemeId[] = ["dark", "light"];

export function ThemeSwitch() {
  const [activeTheme, setActiveTheme] = useState<ThemeId>("dark");

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("light", activeTheme === "light");
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    const previous = meta?.content;
    if (meta)
      meta.content = getComputedStyle(root)
        .getPropertyValue("--surface")
        .trim();
    return () => {
      root.classList.remove("light");
      if (meta && previous !== undefined) meta.content = previous;
    };
  }, [activeTheme]);

  return (
    <div
      role="group"
      aria-label="Tema do catálogo"
      className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low p-1"
    >
      {themeIds.map((themeId) => {
        const option = themeOptions[themeId];
        return (
          <button
            key={themeId}
            type="button"
            aria-label={option.ariaLabel}
            aria-pressed={activeTheme === themeId}
            onClick={() => setActiveTheme(themeId)}
            className="inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-full px-2 text-label-md text-on-surface-variant hover:text-on-surface aria-pressed:bg-surface-container-high aria-pressed:text-on-surface aria-pressed:inset-ring-2 aria-pressed:inset-ring-info lg:px-3"
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {option.icon}
            </svg>
            <span className="hidden lg:inline">{option.name}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ButtonControls() {
  const [count, setCount] = useState(0);
  const addButton = useRef<HTMLButtonElement>(null);

  function changeCount(nextCount: number) {
    if (nextCount === 0) addButton.current?.focus();
    setCount(nextCount);
  }

  return (
    <>
      <CardBody className="flex flex-col justify-center gap-3">
        <Button
          ref={addButton}
          size="lg"
          onClick={() => setCount((value) => value + 1)}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="M8 2v12M2 8h12" />
          </svg>
          Adicionar peça
        </Button>
        <Button
          tone="neutral"
          disabled={count === 0}
          onClick={() => changeCount(count - 1)}
        >
          Desfazer adição
        </Button>
        <Button
          tone="danger"
          size="sm"
          disabled={count === 0}
          onClick={() => changeCount(0)}
        >
          Limpar seleção
        </Button>
      </CardBody>
      <CardFooter className="justify-between">
        <span className="text-body-sm text-on-surface-variant">
          Peças selecionadas
        </span>
        <output
          aria-label="Peças selecionadas"
          className="text-right font-mono text-mono-md tabular-nums"
        >
          {count}
        </output>
      </CardFooter>
    </>
  );
}

export function QuantityField() {
  const [invalid, setInvalid] = useState(true);

  return (
    <Input
      id="quantity"
      name="quantity"
      type="number"
      label="Quantidade"
      min={1}
      required
      defaultValue={0}
      inputMode="numeric"
      autoComplete="off"
      onChange={(event) => setInvalid(!event.currentTarget.validity.valid)}
      error={invalid ? "Informe um número inteiro a partir de 1." : undefined}
      hint={invalid ? undefined : "Informe a quantidade de peças."}
    />
  );
}

export function SaveExample() {
  const [saved, setSaved] = useState(false);

  return (
    <Button
      size="sm"
      tone={saved ? "neutral" : "primary"}
      aria-pressed={saved}
      onClick={() => setSaved((value) => !value)}
    >
      <svg
        aria-hidden="true"
        width="15"
        height="15"
        viewBox="0 0 16 16"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      >
        <path d="M3 2h10v12l-5-3.5L3 14Z" />
      </svg>
      Salvar
    </Button>
  );
}
