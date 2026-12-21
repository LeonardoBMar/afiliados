"use client";
import { Cpu, Mouse, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { Command } from "./coordination";
import type { BuildSnapshot } from "./local-store";
import type { Build, BuildItem } from "./schemas";
import type { BuildEditOptions } from "./use-build-panel-editing";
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
type BuildPanelTotalsProps = {
  prices: BuildSnapshot["prices"];
};
type BuildLineActionsProps = {
  item: BuildItem;
  name: string;
  build: Build;
  edit: (command: Command, options?: BuildEditOptions) => void;
  busy: boolean;
};
type BuildLineProps = {
  item: BuildItem;
  price?: PricedItem;
  build: Build;
  Icon: (typeof groups)[number]["Icon"];
  highlighted: boolean;
  edit: (command: Command, options?: BuildEditOptions) => void;
  busy: boolean;
};
type BuildPanelContentProps = {
  snapshot: BuildSnapshot;
  highlight?: string;
  navigateAway: () => void;
  edit: (command: Command, options?: BuildEditOptions) => void;
  refresh: () => void;
  busy: boolean;
};
export function BuildPanelTotals({ prices }: BuildPanelTotalsProps) {
  if (prices.status !== "available") return null;
  return <Subtotal total={prices.combined} />;
}
export function BuildPanelContent({
  snapshot,
  highlight,
  navigateAway,
  edit,
  refresh,
  busy,
}: BuildPanelContentProps) {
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
      {build.items.length === 0 && (
        <div className="space-y-gutter-sm">
          <p>Sua montagem está vazia.</p>
          <Link
            href="/modo-guiado"
            replace
            onNavigate={navigateAway}
            className="inline-flex min-h-11 items-center text-info underline"
          >
            Encontrar meu PC ideal
          </Link>
        </div>
      )}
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
                build={build}
                price={byId.get(item.modelId)}
                Icon={Icon}
                highlighted={highlight === item.modelId}
                edit={edit}
                busy={busy || prices.status === "loading"}
              />
            ))}
            {available && <Subtotal total={available[cost]} />}
          </section>
        );
      })}
    </>
  );
}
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
function BuildLineActions({
  item,
  name,
  build,
  edit,
  busy,
}: BuildLineActionsProps) {
  const [draft, setDraft] = useState<{ value: string; base: Build }>();
  return (
    <form
      className="flex flex-wrap items-end gap-gutter-xs"
      onSubmit={(event) => {
        event.preventDefault();
        const quantity = Number(draft?.value ?? item.quantity);
        if (Number.isSafeInteger(quantity) && quantity > 0) {
          edit(
            { type: "quantity", modelId: item.modelId, quantity },
            { base: draft?.base ?? build },
          );
          setDraft(undefined);
        }
      }}
    >
      <Input
        name="quantity"
        label="Quantidade"
        aria-label={`Quantidade de ${name}`}
        type="number"
        min={1}
        step={1}
        required
        value={draft?.value ?? String(item.quantity)}
        onChange={(event) =>
          setDraft({
            value: event.currentTarget.value,
            base: draft?.base ?? build,
          })
        }
        disabled={busy}
        className="w-24"
      />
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
function BuildLine({
  item,
  price,
  build,
  Icon,
  highlighted,
  edit,
  busy,
}: BuildLineProps) {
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
      <BuildLineActions
        item={item}
        name={name}
        build={build}
        edit={edit}
        busy={busy}
      />
    </article>
  );
}
function lineDetail(item: BuildItem, price?: PricedItem) {
  if (price?.status === "priced" && price.offer) {
    return `${formatBrlFromCents(price.offer.pixCents)} no PIX · ${price.offer.store}`;
  }
  if (price) return statuses[price.status];
  return item.mode === "reuse" ? "Já possuo" : "Preço pendente";
}
