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
  const total = formatBrlFromCents(configuration.totalCents);
  const breakAt = total.indexOf(".") + 1;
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
                className="grid min-w-0 grid-cols-[auto_1fr] items-start gap-x-gutter-sm gap-y-gutter-xs py-gutter-sm @lg:grid-cols-[auto_1fr_auto]"
              >
                <div
                  aria-hidden="true"
                  className="grid h-12 w-14 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface-variant"
                >
                  <Icon size={22} />
                </div>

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
                <p className="col-span-full min-w-0 text-right font-mono text-mono-md wrap-anywhere tabular-nums @lg:col-span-1 @lg:self-center">
                  {formatBrlFromCents(item.subtotalCents)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
      <CardFooter>
        <div className="grid min-w-0 gap-gutter-xs wrap-anywhere">
          <dl className="text-right">
            <dt className="text-label-md text-on-surface-variant">
              Total das peças no PIX
            </dt>
            <dd className="font-mono text-mono-lg tabular-nums">
              {total.slice(0, breakAt)}
              <wbr />
              {total.slice(breakAt)}
            </dd>
          </dl>
          <p className="text-right font-mono text-mono-sm text-success tabular-nums">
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
