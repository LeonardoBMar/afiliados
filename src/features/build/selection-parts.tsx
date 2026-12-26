"use client";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { slotFor } from "./operations";
import { partChoiceSchema } from "./part-selection";
import type { BuildSnapshot } from "./local-store";
import type { Choice } from "./part-selection";
import type { Build } from "./schemas";
type Lines = Extract<BuildSnapshot["prices"], { status: "available" }>["items"];
type QuantityProps = {
  lines: Lines;
  target?: string;
  quantity: string;
  onChange: (target: string | undefined, quantity: string) => void;
};
type PreviewProps = {
  preview: Build;
  label: string;
  models: { id: string; name: string }[];
  lines: Lines;
};
export function Quantity({ lines, target, quantity, onChange }: QuantityProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <label>
        Posição
        <select
          className="block w-full max-w-full rounded-control border border-outline-control bg-surface p-2"
          value={target ?? ""}
          onChange={(event) => {
            const id = event.currentTarget.value;
            onChange(
              id || undefined,
              String(lines.find((row) => row.modelId === id)?.quantity ?? 1),
            );
          }}
        >
          <option value="">Adicionar outro modelo</option>
          {lines.map((line) => (
            <option key={line.modelId} value={line.modelId}>
              Trocar {line.name}
            </option>
          ))}
        </select>
      </label>
      <Input
        name="quantity"
        label="Quantidade"
        type="number"
        min={1}
        step={1}
        required
        className="w-32"
        value={quantity}
        error={
          partChoiceSchema.shape.quantity.safeParse(Number(quantity)).success
            ? undefined
            : "Informe uma quantidade inteira maior que zero."
        }
        onChange={(event) => onChange(target, event.currentTarget.value)}
      />
    </div>
  );
}
export function Preview({ preview, label, models, lines }: PreviewProps) {
  return (
    <section className="space-y-3 rounded-lg border border-outline-control bg-surface-container-low p-5">
      <h2
        className="text-title-lg"
        ref={(node) => {
          node?.focus();
        }}
        tabIndex={-1}
      >
        Bancada simulada · {label}
      </h2>
      <p>Troca temporária. Sua Minha Build foi preservada.</p>
      {preview.items.map((row) => (
        <p key={row.modelId}>
          {row.quantity} ×{" "}
          {models.find((i) => i.id === row.modelId)?.name ??
            lines.find((i) => i.modelId === row.modelId)?.name ??
            row.modelId}
        </p>
      ))}
      <Link className="underline" href="/design-system/minha-build">
        Voltar à demonstração
      </Link>
    </section>
  );
}
export function positionsFor(
  prices: BuildSnapshot["prices"],
  role: Choice["role"],
) {
  if (prices.status !== "available") return [];
  return prices.items.filter((row) =>
    row.category === "monitor"
      ? role === "monitor"
      : row.position && slotFor(row.position) === role,
  );
}
