"use client";
import { useId } from "react";
import { categoryIcons } from "@/components/catalog/category-icons";
import { CardFooter } from "@/components/ui/card";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import { Alternatives } from "./alternatives";
import type { GuidedConsultationResult } from "../schemas";
type Composition = Extract<
  GuidedConsultationResult,
  { status: "recommended" }
>["configuration"];
const gamingFunctions = {
  cpu: "Executa as instruções do jogo e coordena tarefas como física e comandos.",
  graphics:
    "Gera os quadros que aparecem na tela, incluindo texturas, sombras e efeitos.",
  motherboard:
    "Conecta as peças e define quais processadores, memórias e conexões a torre aceita.",
  memory: "Mantém disponíveis os dados que o jogo e os programas estão usando.",
  storage:
    "Guarda o sistema, os jogos e os arquivos quando o computador está desligado.",
  powerSupply: "Converte a energia da tomada e alimenta as peças da torre.",
  case: "Abriga e protege as peças e direciona a circulação de ar.",
  cooling: "Retira calor das peças para manter a temperatura de operação.",
} satisfies Record<Composition["items"][number]["role"], string>;
const studyFunctions = {
  ...gamingFunctions,
  cpu: "Executa os programas e coordena as tarefas do computador.",
  graphics: "Gera as imagens exibidas no monitor.",
  memory: "Mantém disponíveis os dados dos programas em uso.",
  storage:
    "Guarda o sistema, os programas e os arquivos mesmo com o computador desligado.",
};
const inclusions = {
  graphics: "Vídeo integrado",
  cooling: "Cooler incluído",
};
type Part = Composition["items"][number];
type PartDetailsProps = {
  item: Part;
  model: string;
  functions: typeof gamingFunctions;
};
type PartsProps = {
  configuration: Composition;
  budgetCents: number;
  disabled: boolean;
};
export function formatPartQuantity({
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
  disabled,
}: PartsProps) {
  const study = configuration.evidence.purpose === "study-work";
  const functions = study ? studyFunctions : gamingFunctions;
  const partsTitle = useId();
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
          {configuration.items.map((item, index) => {
            const label = fullCategoryLabels[item.role];
            const Icon = categoryIcons[item.role];
            const quantity = formatPartQuantity(item);
            const model = `${partsTitle}-modelo-${index}`;
            return (
              <li
                key={item.id}
                className="flex min-w-0 flex-wrap items-start gap-x-gutter-sm gap-y-gutter-xs py-gutter-sm @lg:flex-nowrap"
              >
                <div
                  aria-hidden="true"
                  className="grid h-12 w-14 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface-variant"
                >
                  <Icon size={22} />
                </div>

                <div className="min-w-0 flex-1 wrap-anywhere">
                  <p className="text-label-sm text-on-surface-variant">
                    {label}
                  </p>
                  <p id={model} className="text-title-md">
                    {item.name}
                  </p>
                  <div className="flex flex-wrap gap-x-gutter-sm text-body-sm text-on-surface-variant">
                    {item.specifications && (
                      <span>{item.specifications.summary}</span>
                    )}
                    {quantity && <span>{quantity}</span>}
                    {item.included.map((role) => (
                      <span key={role}>{inclusions[role]}</span>
                    ))}
                  </div>
                  <PartDetails
                    item={item}
                    model={model}
                    functions={functions}
                  />
                </div>
                <p className="max-w-full shrink-0 basis-full text-right font-mono text-mono-md wrap-anywhere tabular-nums @lg:basis-auto @lg:self-center">
                  {formatBrlFromCents(item.subtotalCents)}
                </p>
                <Alternatives
                  item={item}
                  configuration={configuration}
                  disabled={disabled}
                />
              </li>
            );
          })}
        </ul>
      </div>
      <PartsTotal configuration={configuration} budgetCents={budgetCents} />
    </>
  );
}
function PartDetails({ item, model, functions }: PartDetailsProps) {
  return (
    <details className="mt-2">
      <summary
        aria-describedby={model}
        className="min-h-11 w-fit cursor-pointer rounded-control py-3 text-label-md text-info hover:underline"
      >
        Para que serve?
      </summary>
      <div className="mt-2 grid gap-gutter-xs pb-gutter-xs text-body-sm text-on-surface-variant">
        <p>{functions[item.role]}</p>
        {item.included.map((role) => (
          <p key={role}>
            <strong>{inclusions[role]}.</strong> {functions[role]}
          </p>
        ))}
        {item.specifications?.detail && <p>{item.specifications.detail}</p>}
      </div>
    </details>
  );
}
function PartsTotal({
  configuration,
  budgetCents,
}: {
  configuration: Composition;
  budgetCents: number;
}) {
  const total = formatBrlFromCents(configuration.totalCents);
  const breakAt = total.indexOf(".") + 1;
  const difference = budgetCents - configuration.totalCents;

  return (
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
  );
}
