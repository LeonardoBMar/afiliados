"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
        <Button tone="neutral" aria-disabled="true">
          Conferindo oferta…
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

export function SpecificationsExample() {
  return (
    <details>
      <summary className="text-label-lg text-info">Ver especificações</summary>
      <p className="mt-2 text-body-sm text-on-surface-variant">Memória GDDR6</p>
    </details>
  );
}
