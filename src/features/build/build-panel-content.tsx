"use client";

import { Cpu, Mouse, Package } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { BuildSnapshot } from "./local-store";
import type { BuildItem } from "./schemas";
import type { Command } from "./coordination";

type PriceView = Extract<BuildSnapshot["prices"], { status: "available" }>;
type PricedItem = PriceView["items"][number];

const groups = [
  { kind: "component", title: "PC", cost: "pc", Icon: Cpu },
  {
    kind: "peripheral",
    title: "Periféricos",
    cost: "peripherals",
    Icon: Mouse,
  },
  {
    kind: "accessory",
    title: "Acessórios",
    cost: "accessories",
    Icon: Package,
  },
] as const;
const statuses: Record<PricedItem["status"], string> = {
  priced: "Preço conferido",
  missing: "Modelo indisponível",
  archived: "Modelo arquivado",
  owned: "Já possuo",
  "no-offer": "Sem oferta",
  "selection-unavailable": "Oferta selecionada indisponível",
  changed: "Oferta alterada",
};

function Subtotal({ total }: { total: PriceView["combined"] }) {
  if (total.status === "empty") return null;
  return (
    <p className="text-label-md text-on-surface-variant">
      {total.status === "total" ? "Total" : "Subtotal conhecido"}{" "}
      <strong className="text-on-surface tabular-nums">
        {formatBrlFromCents(total.knownCents)}
      </strong>
      {total.pending > 0 && (
        <>
          {" "}
          · {total.pending} {total.pending === 1 ? "pendência" : "pendências"}
        </>
      )}
    </p>
  );
}

export function BuildPanelTotals({
  prices,
}: {
  prices: BuildSnapshot["prices"];
}) {
  return prices.status === "available" ? (
    <Subtotal total={prices.combined} />
  ) : null;
}

function BuildLineActions({
  item,
  name,
  edit,
  busy,
}: {
  item: BuildItem;
  name: string;
  edit: (command: Command) => void;
  busy: boolean;
}) {
  return (
    <form
      className="flex flex-wrap items-end gap-gutter-xs"
      onSubmit={(event) => {
        event.preventDefault();
        const quantity = Number(
          new FormData(event.currentTarget).get("quantity"),
        );
        if (Number.isSafeInteger(quantity) && quantity > 0)
          edit({ type: "quantity", modelId: item.modelId, quantity });
      }}
    >
      <label className="flex flex-col gap-1 text-label-md">
        Quantidade
        <input
          key={item.quantity}
          name="quantity"
          aria-label={`Quantidade de ${name}`}
          type="number"
          min={1}
          step={1}
          required
          defaultValue={item.quantity}
          disabled={busy}
          className="min-h-9 w-24 rounded-control border border-outline-control bg-surface-container px-gutter-xs text-on-surface"
        />
      </label>
      <Button
        type="submit"
        size="sm"
        tone="neutral"
        disabled={busy}
        aria-label={`Atualizar quantidade de ${name}`}
      >
        Atualizar
      </Button>
      <Button
        size="sm"
        tone="danger"
        disabled={busy}
        aria-label={`Remover ${name}`}
        onClick={() => edit({ type: "remove", modelId: item.modelId })}
      >
        Remover
      </Button>
    </form>
  );
}

function lineDetail(item: BuildItem, price?: PricedItem) {
  if (price?.status === "priced" && price.offer) {
    return `${formatBrlFromCents(price.offer.pixCents)} no PIX · ${price.offer.store}`;
  }
  if (price) return statuses[price.status];
  return item.mode === "reuse" ? "Já possuo" : "Preço pendente";
}

function BuildLine({
  item,
  price,
  Icon,
  highlighted,
  edit,
  busy,
}: {
  item: BuildItem;
  price?: PricedItem;
  Icon: (typeof groups)[number]["Icon"];
  highlighted: boolean;
  edit: (command: Command) => void;
  busy: boolean;
}) {
  const name = price?.name ?? item.modelId;
  return (
    <article
      tabIndex={-1}
      data-build-model={item.modelId}
      data-highlighted={highlighted || undefined}
      aria-label={name}
      className="space-y-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm data-[highlighted=true]:border-info"
    >
      <div className="flex items-start gap-gutter-sm">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-surface-container-high text-on-surface-variant">
          {price?.thumbnail ? (
            <Image
              src={price.thumbnail}
              alt=""
              width={44}
              height={44}
              className="size-full object-contain"
            />
          ) : (
            <Icon aria-hidden="true" size={22} />
          )}
        </div>
        <div className="min-w-0 wrap-anywhere">
          <h4 className="text-label-lg">{name}</h4>
          <p className="text-body-sm text-on-surface-variant">
            {lineDetail(item, price)}
          </p>
        </div>
      </div>
      <BuildLineActions item={item} name={name} edit={edit} busy={busy} />
    </article>
  );
}

export function BuildPanelContent({
  snapshot,
  highlight,
  edit,
  refresh,
  busy,
}: {
  snapshot: BuildSnapshot;
  highlight?: string;
  edit: (command: Command) => void;
  refresh: () => void;
  busy: boolean;
}) {
  const { build, prices, warning, recovery } = snapshot;
  const available = prices.status === "available" ? prices : undefined;
  const byId = new Map(available?.items.map((item) => [item.modelId, item]));
  return (
    <>
      {warning && <p role="status">{warning}</p>}
      {recovery && <p role="status">{recovery}</p>}
      {prices.status === "loading" && <p role="status">Conferindo preços…</p>}
      {prices.status === "unavailable" && (
        <div className="space-y-gutter-xs">
          <p role="status">
            Não foi possível conferir os preços agora. Suas escolhas continuam
            salvas.
          </p>
          <Button size="sm" tone="neutral" onClick={refresh}>
            Conferir novamente
          </Button>
        </div>
      )}
      {!build.items.length && <p>Sua montagem está vazia.</p>}
      {groups.map(({ kind, title, cost, Icon }) => {
        const items = build.items.filter((item) => item.kind === kind);
        if (!items.length) return null;
        return (
          <section key={kind} className="space-y-gutter-sm">
            <h3 className="text-title-md">{title}</h3>
            {items.map((item) => (
              <BuildLine
                key={item.modelId}
                item={item}
                price={byId.get(item.modelId)}
                Icon={Icon}
                highlighted={highlight === item.modelId}
                edit={edit}
                busy={busy}
              />
            ))}
            {available && <Subtotal total={available[cost]} />}
          </section>
        );
      })}
    </>
  );
}
