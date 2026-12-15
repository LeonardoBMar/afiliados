import {
  CircuitBoard,
  Computer,
  Cpu,
  Fan,
  Gpu,
  HardDrive,
  MemoryStick,
  PlugZap,
} from "lucide-react";
import { useId } from "react";
import { CardFooter } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { GuidedConsultationResult } from "./schemas";

type Composition = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];

const categories = {
  cpu: { label: "Processador", Icon: Cpu },
  graphics: { label: "Placa de vídeo", Icon: Gpu },
  motherboard: { label: "Placa-mãe", Icon: CircuitBoard },
  memory: { label: "Memória", Icon: MemoryStick },
  storage: { label: "Armazenamento", Icon: HardDrive },
  powerSupply: { label: "Fonte", Icon: PlugZap },
  case: { label: "Gabinete", Icon: Computer },
  cooling: { label: "Refrigeração", Icon: Fan },
} satisfies Record<
  Composition["items"][number]["role"],
  { label: string; Icon: typeof Cpu }
>;

const inclusions = {
  graphics: "Vídeo integrado",
  cooling: "Cooler incluído",
};

function formatQuantity({
  quantity,
  role,
  unitsPerKit,
}: Composition["items"][number]) {
  if (unitsPerKit !== undefined) {
    const kind = quantity === 1 ? "kit" : "kits";
    const units = role === "memory" ? "módulos" : "unidades";
    return `${quantity} ${kind} de ${unitsPerKit} ${units}`;
  }
  return quantity > 1 ? `${quantity} unidades` : undefined;
}

export function GuidedParts({
  configuration,
  budgetCents,
}: {
  configuration: Composition;
  budgetCents: number;
}) {
  const partsTitle = useId();
  const difference = budgetCents - configuration.totalCents;

  return (
    <>
      <div className="@container border-t border-outline-variant pt-gutter-md">
        <h3 id={partsTitle} className="pb-gutter-xs text-title-lg">
          Peças da torre
        </h3>
        <ul
          role="list"
          aria-labelledby={partsTitle}
          className="divide-y divide-outline-variant"
        >
          {configuration.items.map((item) => {
            const { label, Icon } = categories[item.role];
            const quantity = formatQuantity(item);
            return (
              <li
                key={item.id}
                className="flex min-w-0 items-start gap-gutter-sm py-gutter-sm"
              >
                <div
                  aria-hidden="true"
                  className="grid h-12 w-14 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface-variant"
                >
                  <Icon size={22} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs @lg:flex-row @lg:items-center @lg:justify-between @lg:gap-gutter-sm">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="text-label-sm text-on-surface-variant">
                      {label}
                    </p>
                    <p className="text-title-md">{item.name}</p>
                    <div className="flex flex-wrap gap-x-gutter-sm text-body-sm text-on-surface-variant">
                      {quantity && <span>{quantity}</span>}
                      {item.included.map((role) => (
                        <span key={role}>{inclusions[role]}</span>
                      ))}
                    </div>
                  </div>
                  <p className="max-w-full shrink-0 self-end text-right font-mono text-mono-md wrap-anywhere tabular-nums @lg:self-auto">
                    {formatBrlFromCents(item.subtotalCents)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <CardFooter className="@container">
        <div className="grid min-w-0 gap-gutter-xs wrap-anywhere">
          <dl>
            <dt className="text-label-md text-on-surface-variant">
              Total das peças no PIX
            </dt>
            <dd className="font-mono text-mono-md tabular-nums @sm:text-mono-lg">
              {formatBrlFromCents(configuration.totalCents)}
            </dd>
          </dl>
          <p className="text-body-sm text-success">
            {difference === 0
              ? "Total igual ao seu teto"
              : `${formatBrlFromCents(difference)} abaixo do seu teto`}
          </p>
          <p className="text-body-sm text-on-surface-variant">
            O orçamento não inclui frete, montagem, sistema operacional ou
            periféricos.
          </p>
        </div>
      </CardFooter>
    </>
  );
}
