"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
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

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("light", activeTheme === "light");
    return () => {
      root.classList.remove("light");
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
            className="inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-full px-2 text-label-md text-on-surface-variant hover:text-on-surface aria-pressed:bg-surface-container-high aria-pressed:text-on-surface lg:px-3"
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

export function ButtonExample() {
  const [count, setCount] = useState(0);

  return (
    <Card>
      <CardHeader>
        <h3 className="text-headline-md">Botões</h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Button
        </code>
      </CardHeader>
      <CardBody className="flex flex-col justify-center gap-3">
        <Button size="lg" onClick={() => setCount((value) => value + 1)}>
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
          onClick={() => setCount((value) => value - 1)}
        >
          Desfazer adição
        </Button>
        <Button
          tone="danger"
          size="sm"
          disabled={count === 0}
          onClick={() => setCount(0)}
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
    </Card>
  );
}

export function InputExample() {
  const [invalid, setInvalid] = useState(true);

  return (
    <Card>
      <CardHeader>
        <h3 className="text-headline-md">Campos de texto</h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Input
        </code>
      </CardHeader>
      <CardBody className="@container grid content-center">
        <div className="grid gap-5 @xs:grid-cols-2">
          <Input
            id="setup"
            name="setup"
            label="Nome do setup"
            placeholder="Ex. Estúdio 01…"
            autoComplete="off"
            className="@xs:col-span-2"
          />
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
            onChange={(event) =>
              setInvalid(!event.currentTarget.validity.valid)
            }
            error={
              invalid ? "Informe um número inteiro a partir de 1." : undefined
            }
            hint={invalid ? undefined : "Informe a quantidade de peças."}
          />
          <Input
            id="part-availability"
            name="part-availability"
            label="Disponibilidade"
            defaultValue="Sem estoque"
            disabled
          />
        </div>
      </CardBody>
    </Card>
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
