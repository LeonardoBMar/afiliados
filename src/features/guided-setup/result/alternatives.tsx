"use client";
import { ArrowLeftRight } from "lucide-react";
import { createContext, useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import type { Configuration as Composition } from "../offers/offer-recheck";
type Part = Composition["items"][number];
type AlternativesProps = {
  item: Part;
  configuration: Composition;
  disabled: boolean;
};
type Start = (
  role: Part["role"],
  target: string | null,
  quantity: number,
  token: string,
) => void;
export const AlternativeContext = createContext<Start | null>(null);
export function Alternatives({
  item,
  configuration,
  disabled,
}: AlternativesProps) {
  const start = useContext(AlternativeContext);
  const [error, setError] = useState(false);
  const token = configuration.revisionToken;
  if (!start || !token) return null;
  function open(role: Part["role"]) {
    if (!start || !token) return;
    try {
      setError(false);
      start(
        role,
        role === item.role ? item.id : null,
        role === item.role ? item.quantity : 1,
        token,
      );
    } catch {
      setError(true);
    }
  }
  const label = `Trocar ${fullCategoryLabels[item.role]}`;
  return (
    <div className="flex flex-wrap items-center justify-end gap-1 self-center @lg:max-w-2/5">
      <Button
        size="sm"
        tone="neutral"
        aria-label={label}
        title={label}
        data-guided-focus={`trocar-${item.id}`}
        disabled={disabled}
        onClick={() => open(item.role)}
      >
        <ArrowLeftRight size={18} aria-hidden="true" />
      </Button>
      {item.included
        .filter(
          (role) => !configuration.items.some((part) => part.role === role),
        )
        .map((role) => (
          <Button
            key={role}
            size="sm"
            tone="neutral"
            disabled={disabled}
            data-guided-focus={`adicionar-${role}`}
            onClick={() => open(role)}
          >
            {role === "graphics"
              ? "Adicionar placa de vídeo dedicada"
              : "Escolher outro cooler"}
          </Button>
        ))}
      {error && (
        <p role="alert">
          Não foi possível abrir a seleção. Permita o armazenamento da aba e
          consulte novamente.
        </p>
      )}
    </div>
  );
}
